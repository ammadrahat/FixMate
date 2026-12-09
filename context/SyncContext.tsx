import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useRef,
} from 'react';
import { View, Text, StyleSheet } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { JobOrder, JobStatus, ProviderService } from '@/types';
import { Spacing, BorderRadius } from '@/constants/Theme';
import { useTheme } from '@/context/ThemeContext';

const MAX_SYNC_RETRIES = 5;

const STORAGE_KEYS = {
  ORDERS_PREFIX: '@fixmate_orders_',
  PROVIDER_SERVICES: '@fixmate_provider_services',
  SYNC_QUEUE_PREFIX: '@fixmate_sync_queue_',
  DELETED_SERVICES: '@fixmate_deleted_services',
};

export type SyncOperationType =
  | 'CREATE_ORDER'
  | 'CANCEL_ORDER'
  | 'POSTPONE_ORDER'
  | 'ACCEPT_ORDER'
  | 'DECLINE_ORDER'
  | 'COMPLETE_ORDER'
  | 'CREATE_SERVICE'
  | 'TOGGLE_SERVICE'
  | 'DELETE_SERVICE';

export interface SyncQueueItem {
  id: string;
  type: SyncOperationType;
  payload: any;
  timestamp: number;
  retryCount: number;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isUuid(val?: string | null): boolean {
  return Boolean(val && UUID_REGEX.test(val));
}

function generateUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function toScheduledIso(dateInput?: string): string {
  if (!dateInput) {
    return new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  }
  const trimmed = dateInput.trim();
  const parsed = Date.parse(trimmed);
  if (!Number.isNaN(parsed) && /^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
    return new Date(parsed).toISOString();
  }

  const lower = trimmed.toLowerCase();
  const base = new Date();

  if (lower.includes('asap') || lower.includes('emergency') || lower.includes('45-60')) {
    return new Date(Date.now() + 45 * 60 * 1000).toISOString();
  }
  if (lower.includes('tomorrow')) {
    base.setDate(base.getDate() + 1);
  } else if (lower.includes('weekend')) {
    const day = base.getDay();
    const diff = day === 6 ? 7 : 6 - day;
    base.setDate(base.getDate() + diff);
  } else if (lower.includes('next monday')) {
    const day = base.getDay();
    const diff = ((8 - day) % 7) || 7;
    base.setDate(base.getDate() + diff);
  } else if (!lower.includes('today')) {
    base.setDate(base.getDate() + 1);
  }

  if (lower.includes('morning') || lower.includes('10:00') || lower.includes('9:00') || lower.includes('11:00')) {
    base.setHours(10, 0, 0, 0);
  } else if (lower.includes('afternoon') || lower.includes('2:00') || lower.includes('2:30') || lower.includes('3:00')) {
    base.setHours(14, 30, 0, 0);
  } else if (lower.includes('evening') || lower.includes('5:00') || lower.includes('6:00')) {
    base.setHours(18, 0, 0, 0);
  }

  return base.toISOString();
}

function toDbOrderPayload(order: JobOrder) {
  return {
    id: order.id,
    customer_id: order.customer_id,
    customer_name: order.customer_name || 'Valued Customer',
    customer_phone: order.customer_phone || '',
    customer_phone_verified: Boolean(order.customer_phone_verified),
    provider_id: order.provider_id && isUuid(order.provider_id) ? order.provider_id : null,
    provider_name: order.provider_name || null,
    service_title: order.service_title,
    category: order.category,
    status: order.status,
    description: order.description || '',
    scheduled_date: toScheduledIso(order.scheduled_date),
    scheduled_label: order.scheduled_label || order.scheduled_date,
    postpone_reason: order.postpone_reason || null,
    cancel_reason: order.cancel_reason || null,
    declined_provider_ids: order.declined_provider_ids || [],
    address: order.address,
    city: order.city,
    sector: order.sector || null,
    latitude: order.latitude ?? null,
    longitude: order.longitude ?? null,
    amount: Number(order.amount) || 1000,
    booking_mode: order.booking_mode || 'express',
    photo_urls: order.photo_urls || [],
    start_otp: order.start_otp || null,
    before_photo_url: order.before_photo_url || null,
    after_photo_url: order.after_photo_url || null,
    created_at: order.created_at || new Date().toISOString(),
  };
}

function fromDbOrderRow(row: any): JobOrder {
  return {
    id: row.id,
    customer_id: row.customer_id,
    customer_name: row.customer_name || undefined,
    customer_phone: row.customer_phone || undefined,
    customer_phone_verified: Boolean(row.customer_phone_verified),
    provider_id: row.provider_id || null,
    provider_name: row.provider_name || undefined,
    service_title: row.service_title,
    category: row.category,
    status: row.status as JobStatus,
    description: row.description || undefined,
    scheduled_date: row.scheduled_label || row.scheduled_date,
    scheduled_label: row.scheduled_label || undefined,
    postpone_reason: row.postpone_reason || undefined,
    cancel_reason: row.cancel_reason || undefined,
    declined_provider_ids: Array.isArray(row.declined_provider_ids) ? row.declined_provider_ids : [],
    address: row.address,
    city: row.city,
    sector: row.sector || undefined,
    latitude: row.latitude ?? undefined,
    longitude: row.longitude ?? undefined,
    amount: Number(row.amount) || 0,
    booking_mode: row.booking_mode || 'express',
    photo_urls: Array.isArray(row.photo_urls) ? row.photo_urls : [],
    start_otp: row.start_otp || undefined,
    otp_verified_at: row.otp_verified_at || undefined,
    before_photo_url: row.before_photo_url || undefined,
    after_photo_url: row.after_photo_url || undefined,
    warranty_expires_at: row.warranty_expires_at || undefined,
    customer_rating: row.customer_rating ?? undefined,
    created_at: row.created_at,
  };
}

const INITIAL_DEMO_ORDERS: JobOrder[] = [
  {
    id: 'ord-101',
    customer_id: 'mock-cust-1',
    customer_name: 'Ahmed Khan',
    customer_phone: '+92 300 1234567',
    service_title: 'Bathroom Leakage & Angle Valve Repair',
    category: 'Plumbing',
    status: 'in_progress',
    provider_name: 'Usman Ghani (Plumber)',
    scheduled_date: 'Today, 2:30 PM',
    scheduled_label: 'Today, 2:30 PM',
    address: 'House # 18-A, Street 4, Chaklala Scheme 3',
    city: 'Rawalpindi',
    amount: 1200,
    created_at: '2026-10-09T10:00:00Z',
  },
  {
    id: 'ord-102',
    customer_id: 'mock-cust-1',
    customer_name: 'Ahmed Khan',
    customer_phone: '+92 300 1234567',
    service_title: 'Ceiling Fan & LED Chandelier Installation',
    category: 'Electrical Work',
    status: 'completed',
    provider_name: 'Tariq Mehmood (Electrician)',
    scheduled_date: 'Yesterday, 11:00 AM',
    scheduled_label: 'Yesterday, 11:00 AM',
    address: 'House # 42, Phase 4, Bahria Town',
    city: 'Rawalpindi',
    amount: 1800,
    created_at: '2026-10-08T09:30:00Z',
  },
];

const INITIAL_DEMO_SERVICES: ProviderService[] = [
  {
    id: 'srv-101',
    provider_id: 'mock-prov-1',
    title: 'Emergency Pipe Leakage & Sanitary Repair',
    category: 'Plumbing',
    description: 'Quick response pipe fixing, mixer installation, and drain unblocking.',
    price: 1500,
    duration: '1-2 Hours',
    is_active: true,
    created_at: '2026-10-08T08:00:00Z',
  },
  {
    id: 'srv-102',
    provider_id: 'mock-prov-1',
    title: 'Water Tank Overhaul & Motor Connection',
    category: 'Plumbing',
    description: 'Complete water storage cleaning, float switch wiring, and pressure check.',
    price: 2500,
    duration: '2-3 Hours',
    is_active: true,
    created_at: '2026-10-09T12:00:00Z',
  },
];

export interface SyncContextType {
  isOnline: boolean;
  pendingCount: number;
  isLoading: boolean;
  orders: JobOrder[];
  services: ProviderService[];
  syncNow: () => Promise<{ success: boolean; syncedCount: number; errors: any[] }>;
  createOrder: (orderData: Partial<JobOrder>) => Promise<{ success: boolean; order: JobOrder; isOffline: boolean }>;
  cancelOrder: (orderId: string, reason?: string) => Promise<{ success: boolean; isOffline: boolean }>;
  postponeOrder: (orderId: string, newDate: string, reason?: string) => Promise<{ success: boolean; isOffline: boolean }>;
  acceptOrder: (orderId: string, providerId?: string, providerName?: string) => Promise<{ success: boolean; isOffline: boolean }>;
  declineOrder: (orderId: string, providerId?: string) => Promise<{ success: boolean; isOffline: boolean }>;
  completeOrder: (orderId: string, afterPhotoUrl?: string) => Promise<{ success: boolean; isOffline: boolean }>;
  createService: (serviceData: Partial<ProviderService>) => Promise<{ success: boolean; service: ProviderService; isOffline: boolean }>;
  toggleService: (serviceId: string, requesterId?: string) => Promise<{ success: boolean; isOffline: boolean }>;
  deleteService: (serviceId: string, requesterId?: string) => Promise<{ success: boolean; isOffline: boolean }>;
  refreshOrders: () => Promise<void>;
  refreshServices: () => Promise<void>;
  clearQueue: () => Promise<void>;
}

const SyncContext = createContext<SyncContextType | undefined>(undefined);

function useSafeAuth() {
  try {
    return useAuth();
  } catch {
    return null;
  }
}

const isServer = typeof window === 'undefined';

async function safeGetItem(key: string): Promise<string | null> {
  if (isServer) return null;
  try {
    return await AsyncStorage.getItem(key);
  } catch {
    return null;
  }
}

async function safeSetItem(key: string, value: string): Promise<void> {
  if (isServer) return;
  try {
    await AsyncStorage.setItem(key, value);
  } catch {}
}

export function SyncProvider({
  children,
  userId: propUserId,
}: {
  children: React.ReactNode;
  userId?: string;
}) {
  const auth = useSafeAuth();
  const currentUserId = propUserId || auth?.user?.id || auth?.profile?.id || 'guest-user';
  const isLiveAuthenticated = isSupabaseConfigured && isUuid(currentUserId);

  const ordersCacheKey = `${STORAGE_KEYS.ORDERS_PREFIX}${currentUserId}`;
  const queueCacheKey = `${STORAGE_KEYS.SYNC_QUEUE_PREFIX}${currentUserId}`;

  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [pendingCount, setPendingCount] = useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [orders, setOrders] = useState<JobOrder[]>([]);
  const [services, setServices] = useState<ProviderService[]>([]);

  const isSyncingRef = useRef<boolean>(false);
  const previousOnlineRef = useRef<boolean>(true);

  const checkConnectivity = useCallback(async (): Promise<boolean> => {
    if (typeof navigator !== 'undefined' && 'onLine' in navigator && !navigator.onLine) {
      return false;
    }

    if (isSupabaseConfigured) {
      try {
        const { error } = await supabase.from('services').select('id').limit(1);
        if (!error) return true;
      } catch {
        // Fall through to navigator check
      }
    }

    return typeof navigator !== 'undefined' && 'onLine' in navigator ? navigator.onLine : true;
  }, []);

  const getQueue = useCallback(async (): Promise<SyncQueueItem[]> => {
    const raw = await safeGetItem(queueCacheKey);
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as SyncQueueItem[]) : [];
    } catch {
      return [];
    }
  }, [queueCacheKey]);

  const saveQueue = useCallback(
    async (queue: SyncQueueItem[]): Promise<void> => {
      await safeSetItem(queueCacheKey, JSON.stringify(queue));
      setPendingCount(queue.length);
    },
    [queueCacheKey]
  );

  const addToQueue = useCallback(
    async (type: SyncOperationType, payload: any): Promise<void> => {
      const currentQueue = await getQueue();
      const newItem: SyncQueueItem = {
        id: `sync-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        type,
        payload,
        timestamp: Date.now(),
        retryCount: 0,
      };
      await saveQueue([...currentQueue, newItem]);
    },
    [getQueue, saveQueue]
  );

  const clearQueue = useCallback(async () => {
    await saveQueue([]);
  }, [saveQueue]);

  const loadOrdersFromCache = useCallback(async (): Promise<JobOrder[]> => {
    const raw = await safeGetItem(ordersCacheKey);
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed;
        }
      } catch {}
    }
    if (!isSupabaseConfigured && currentUserId !== 'guest-user') {
      await safeSetItem(ordersCacheKey, JSON.stringify(INITIAL_DEMO_ORDERS));
      return INITIAL_DEMO_ORDERS;
    }
    return [];
  }, [ordersCacheKey, currentUserId]);

  const saveOrdersToCache = useCallback(
    async (newOrders: JobOrder[]): Promise<void> => {
      setOrders(newOrders);
      await safeSetItem(ordersCacheKey, JSON.stringify(newOrders));
    },
    [ordersCacheKey]
  );

  const getDeletedServiceIds = useCallback(async (): Promise<Set<string>> => {
    const raw = await safeGetItem(STORAGE_KEYS.DELETED_SERVICES);
    if (!raw) return new Set();
    try {
      const arr = JSON.parse(raw);
      return new Set(Array.isArray(arr) ? arr : []);
    } catch {
      return new Set();
    }
  }, []);

  const markServiceAsDeleted = useCallback(
    async (serviceId: string): Promise<void> => {
      const ids = await getDeletedServiceIds();
      ids.add(serviceId);
      await safeSetItem(STORAGE_KEYS.DELETED_SERVICES, JSON.stringify(Array.from(ids)));
    },
    [getDeletedServiceIds]
  );

  const loadServicesFromCache = useCallback(async (): Promise<ProviderService[]> => {
    const deletedIds = await getDeletedServiceIds();
    const raw = await safeGetItem(STORAGE_KEYS.PROVIDER_SERVICES);
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed.filter((s: ProviderService) => !deletedIds.has(s.id));
        }
      } catch {}
    }
    if (!isSupabaseConfigured) {
      const filteredDemo = INITIAL_DEMO_SERVICES.filter((s) => !deletedIds.has(s.id));
      await safeSetItem(STORAGE_KEYS.PROVIDER_SERVICES, JSON.stringify(filteredDemo));
      return filteredDemo;
    }
    return [];
  }, [getDeletedServiceIds]);

  const saveServicesToCache = useCallback(async (newServices: ProviderService[]): Promise<void> => {
    setServices(newServices);
    await safeSetItem(STORAGE_KEYS.PROVIDER_SERVICES, JSON.stringify(newServices));
  }, []);

  const refreshOrders = useCallback(async () => {
    if (isLiveAuthenticated) {
      try {
        const { data, error } = await supabase
          .from('job_orders')
          .select('*')
          .order('created_at', { ascending: false });

        if (!error && Array.isArray(data)) {
          setIsOnline(true);
          const remoteOrders = data.map(fromDbOrderRow);
          const orderMap = new Map<string, JobOrder>();
          for (const ord of remoteOrders) {
            orderMap.set(ord.id, ord);
          }

          // Preserve unsynced local bookings/updates in the queue so refresh never wipes them
          const pendingQueue = await getQueue();
          for (const item of pendingQueue) {
            if (item.type === 'CREATE_ORDER' && item.payload?.id && !orderMap.has(item.payload.id)) {
              orderMap.set(item.payload.id, item.payload as JobOrder);
            } else if (item.type === 'CANCEL_ORDER' && orderMap.has(item.payload?.orderId)) {
              const existing = orderMap.get(item.payload.orderId)!;
              orderMap.set(existing.id, { ...existing, status: 'cancelled', cancel_reason: item.payload.reason });
            } else if (item.type === 'POSTPONE_ORDER' && orderMap.has(item.payload?.orderId)) {
              const existing = orderMap.get(item.payload.orderId)!;
              orderMap.set(existing.id, {
                ...existing,
                status: 'postponed',
                scheduled_date: item.payload.newDate,
                scheduled_label: item.payload.newDate,
                postpone_reason: item.payload.reason,
              });
            } else if (item.type === 'ACCEPT_ORDER' && orderMap.has(item.payload?.orderId)) {
              const existing = orderMap.get(item.payload.orderId)!;
              orderMap.set(existing.id, {
                ...existing,
                status: 'accepted',
                provider_id: item.payload.providerId,
                provider_name: item.payload.providerName,
              });
            } else if (item.type === 'COMPLETE_ORDER' && orderMap.has(item.payload?.orderId)) {
              const existing = orderMap.get(item.payload.orderId)!;
              orderMap.set(existing.id, { ...existing, status: 'completed' });
            }
          }

          await saveOrdersToCache(Array.from(orderMap.values()));
          return;
        }
      } catch {}
    }
    const cached = await loadOrdersFromCache();
    setOrders(cached);
  }, [isLiveAuthenticated, getQueue, loadOrdersFromCache, saveOrdersToCache]);

  const refreshServices = useCallback(async () => {
    const deletedIds = await getDeletedServiceIds();
    const localCached = await loadServicesFromCache();

    if (isSupabaseConfigured) {
      try {
        const { data, error } = await supabase
          .from('provider_services')
          .select('*')
          .order('created_at', { ascending: false });

        if (!error && Array.isArray(data)) {
          setIsOnline(true);
          const serviceMap = new Map<string, ProviderService>();
          for (const item of data as ProviderService[]) {
            if (!deletedIds.has(item.id)) {
              serviceMap.set(item.id, item);
            }
          }
          // Keep locally created services owned by this user if not yet synced
          for (const item of localCached) {
            if (
              !deletedIds.has(item.id) &&
              !serviceMap.has(item.id) &&
              isUuid(item.provider_id) &&
              item.provider_id === currentUserId
            ) {
              serviceMap.set(item.id, item);
              const { error: upsertErr } = await supabase
                .from('provider_services')
                .upsert([item], { onConflict: 'id' });
              if (upsertErr) {
                console.warn('Failed to backfill local service ad to Supabase:', upsertErr.message);
              }
            }
          }
          const merged = Array.from(serviceMap.values());
          await saveServicesToCache(merged);
          return;
        }
      } catch {}
    }
    setServices(localCached);
  }, [currentUserId, getDeletedServiceIds, loadServicesFromCache, saveServicesToCache]);

  const syncNow = useCallback(async (): Promise<{
    success: boolean;
    syncedCount: number;
    errors: any[];
  }> => {
    if (isSyncingRef.current) {
      return { success: false, syncedCount: 0, errors: ['Sync already in progress'] };
    }

    isSyncingRef.current = true;
    const errors: any[] = [];
    let syncedCount = 0;

    try {
      const online = await checkConnectivity();
      setIsOnline(online);

      if (!online) {
        return { success: false, syncedCount: 0, errors: ['Network offline'] };
      }

      const queue = await getQueue();
      if (queue.length === 0) {
        setPendingCount(0);
        return { success: true, syncedCount: 0, errors: [] };
      }

      const remainingQueue: SyncQueueItem[] = [];

      for (const item of queue) {
        try {
          if (isLiveAuthenticated) {
            switch (item.type) {
              case 'CREATE_ORDER': {
                if (!isUuid(item.payload?.id) || !isUuid(item.payload?.customer_id)) {
                  // Discard legacy non-UUID demo items instead of retrying forever
                  syncedCount++;
                  continue;
                }
                const { error } = await supabase
                  .from('job_orders')
                  .upsert([toDbOrderPayload(item.payload)], { onConflict: 'id' });
                if (error) throw error;
                break;
              }
              case 'CANCEL_ORDER': {
                if (!isUuid(item.payload?.orderId)) {
                  syncedCount++;
                  continue;
                }
                const { error } = await supabase
                  .from('job_orders')
                  .update({
                    status: 'cancelled',
                    cancel_reason: item.payload.reason || null,
                    updated_at: new Date().toISOString(),
                  })
                  .eq('id', item.payload.orderId);
                if (error) throw error;
                break;
              }
              case 'POSTPONE_ORDER': {
                if (!isUuid(item.payload?.orderId)) {
                  syncedCount++;
                  continue;
                }
                const { error } = await supabase
                  .from('job_orders')
                  .update({
                    status: 'postponed',
                    scheduled_date: toScheduledIso(item.payload.newDate),
                    scheduled_label: item.payload.newDate,
                    postpone_reason: item.payload.reason || null,
                    updated_at: new Date().toISOString(),
                  })
                  .eq('id', item.payload.orderId);
                if (error) throw error;
                break;
              }
              case 'ACCEPT_ORDER': {
                if (!isUuid(item.payload?.orderId)) {
                  syncedCount++;
                  continue;
                }
                const { data: rpcRes, error } = await supabase.rpc('accept_job_order', {
                  p_order_id: item.payload.orderId,
                  p_provider_name: item.payload.providerName || 'Verified FixMate Pro',
                });
                if (error) throw error;
                if (rpcRes && rpcRes.success === false) {
                  throw new Error(rpcRes.error || 'Could not accept order');
                }
                break;
              }
              case 'DECLINE_ORDER': {
                if (!isUuid(item.payload?.orderId)) {
                  syncedCount++;
                  continue;
                }
                const { error } = await supabase.rpc('decline_job_order', {
                  p_order_id: item.payload.orderId,
                });
                if (error) throw error;
                break;
              }
              case 'COMPLETE_ORDER': {
                if (!isUuid(item.payload?.orderId)) {
                  syncedCount++;
                  continue;
                }
                const { data: rpcRes, error } = await supabase.rpc('complete_job_order', {
                  p_order_id: item.payload.orderId,
                });
                if (error) throw error;
                if (rpcRes && rpcRes.success === false) {
                  throw new Error(rpcRes.error || 'Could not complete order');
                }
                break;
              }
              case 'CREATE_SERVICE': {
                const { error } = await supabase
                  .from('provider_services')
                  .upsert([item.payload], { onConflict: 'id' });
                if (error) throw error;
                break;
              }
              case 'TOGGLE_SERVICE': {
                const { error } = await supabase
                  .from('provider_services')
                  .update({ is_active: item.payload.is_active })
                  .eq('id', item.payload.serviceId);
                if (error) throw error;
                break;
              }
              case 'DELETE_SERVICE': {
                const { error } = await supabase
                  .from('provider_services')
                  .delete()
                  .eq('id', item.payload.serviceId);
                if (error) throw error;
                break;
              }
            }
          }
          syncedCount++;
        } catch (err: any) {
          console.warn('Sync item failed, keeping in queue:', item.type, err?.message || err);
          errors.push({ item, error: err?.message || 'Sync failed' });
          item.retryCount += 1;
          // Never silently drop real user ads/bookings after a short retry window
          remainingQueue.push(item);
        }
      }

      await saveQueue(remainingQueue);
      await refreshOrders();
      await refreshServices();

      return {
        success: errors.length === 0,
        syncedCount,
        errors,
      };
    } finally {
      isSyncingRef.current = false;
    }
  }, [
    checkConnectivity,
    getQueue,
    saveQueue,
    refreshOrders,
    refreshServices,
    isLiveAuthenticated,
  ]);

  const createOrder = useCallback(
    async (
      orderData: Partial<JobOrder>
    ): Promise<{ success: boolean; order: JobOrder; isOffline: boolean }> => {
      const now = new Date().toISOString();
      const chosenDate = orderData.scheduled_label || orderData.scheduled_date || 'Today, Flexible';
      const orderId = orderData.id && isUuid(orderData.id) ? orderData.id : generateUuid();

      const newOrder: JobOrder = {
        id: orderId,
        customer_id: orderData.customer_id || currentUserId,
        customer_name: orderData.customer_name || auth?.profile?.full_name || 'Valued Customer',
        customer_phone: orderData.customer_phone || auth?.profile?.phone || '',
        customer_phone_verified: orderData.customer_phone_verified ?? auth?.isPhoneVerified ?? false,
        provider_id: orderData.provider_id || null,
        provider_name: orderData.provider_name || undefined,
        service_title: orderData.service_title || 'General Maintenance Service',
        category: orderData.category || 'Maintenance',
        status: orderData.status || 'pending',
        description: orderData.description || '',
        scheduled_date: chosenDate,
        scheduled_label: chosenDate,
        address: orderData.address || 'Standard Address',
        city: orderData.city || 'Rawalpindi',
        sector: orderData.sector || undefined,
        latitude: orderData.latitude ?? undefined,
        longitude: orderData.longitude ?? undefined,
        amount: orderData.amount || 1000,
        booking_mode: orderData.booking_mode || 'express',
        photo_urls: orderData.photo_urls || [],
        declined_provider_ids: [],
        created_at: orderData.created_at || now,
      };

      const currentOrders = await loadOrdersFromCache();
      const updatedOrders = [newOrder, ...currentOrders.filter((o) => o.id !== newOrder.id)];
      await saveOrdersToCache(updatedOrders);

      let isOffline = true;
      if (isLiveAuthenticated) {
        try {
          const { error } = await supabase
            .from('job_orders')
            .upsert([toDbOrderPayload(newOrder)], { onConflict: 'id' });
          if (!error) {
            isOffline = false;
            setIsOnline(true);
          } else {
            console.warn('Supabase createOrder error:', error.message);
            await addToQueue('CREATE_ORDER', newOrder);
          }
        } catch (err: any) {
          console.warn('Supabase createOrder exception:', err?.message);
          await addToQueue('CREATE_ORDER', newOrder);
        }
      } else if (!isSupabaseConfigured) {
        isOffline = false;
      } else {
        await addToQueue('CREATE_ORDER', newOrder);
      }

      return { success: true, order: newOrder, isOffline };
    },
    [
      currentUserId,
      auth?.profile?.full_name,
      auth?.profile?.phone,
      auth?.isPhoneVerified,
      isOnline,
      isLiveAuthenticated,
      loadOrdersFromCache,
      saveOrdersToCache,
      addToQueue,
    ]
  );

  const cancelOrder = useCallback(
    async (orderId: string, reason?: string): Promise<{ success: boolean; isOffline: boolean }> => {
      const currentOrders = await loadOrdersFromCache();
      const updatedOrders = currentOrders.map((ord) =>
        ord.id === orderId
          ? { ...ord, status: 'cancelled' as JobStatus, cancel_reason: reason }
          : ord
      );
      await saveOrdersToCache(updatedOrders);

      let isOffline = true;
      if (isLiveAuthenticated && isUuid(orderId)) {
        try {
          const { error } = await supabase
            .from('job_orders')
            .update({
              status: 'cancelled',
              cancel_reason: reason || null,
              updated_at: new Date().toISOString(),
            })
            .eq('id', orderId);

          if (!error) {
            isOffline = false;
            setIsOnline(true);
          } else {
            console.warn('Supabase cancelOrder error:', error.message);
            await addToQueue('CANCEL_ORDER', { orderId, reason });
          }
        } catch {
          await addToQueue('CANCEL_ORDER', { orderId, reason });
        }
      } else if (!isSupabaseConfigured) {
        isOffline = false;
      } else {
        await addToQueue('CANCEL_ORDER', { orderId, reason });
      }

      return { success: true, isOffline };
    },
    [isOnline, isLiveAuthenticated, loadOrdersFromCache, saveOrdersToCache, addToQueue]
  );

  const postponeOrder = useCallback(
    async (
      orderId: string,
      newDate: string,
      reason?: string
    ): Promise<{ success: boolean; isOffline: boolean }> => {
      const currentOrders = await loadOrdersFromCache();
      const updatedOrders = currentOrders.map((ord) =>
        ord.id === orderId
          ? {
              ...ord,
              status: 'postponed' as JobStatus,
              scheduled_date: newDate,
              scheduled_label: newDate,
              postpone_reason: reason,
            }
          : ord
      );
      await saveOrdersToCache(updatedOrders);

      let isOffline = true;
      if (isLiveAuthenticated && isUuid(orderId)) {
        try {
          const { error } = await supabase
            .from('job_orders')
            .update({
              status: 'postponed',
              scheduled_date: toScheduledIso(newDate),
              scheduled_label: newDate,
              postpone_reason: reason || null,
              updated_at: new Date().toISOString(),
            })
            .eq('id', orderId);

          if (!error) {
            isOffline = false;
            setIsOnline(true);
          } else {
            console.warn('Supabase postponeOrder error:', error.message);
            await addToQueue('POSTPONE_ORDER', { orderId, newDate, reason });
          }
        } catch {
          await addToQueue('POSTPONE_ORDER', { orderId, newDate, reason });
        }
      } else if (!isSupabaseConfigured) {
        isOffline = false;
      } else {
        await addToQueue('POSTPONE_ORDER', { orderId, newDate, reason });
      }

      return { success: true, isOffline };
    },
    [isOnline, isLiveAuthenticated, loadOrdersFromCache, saveOrdersToCache, addToQueue]
  );

  const acceptOrder = useCallback(
    async (
      orderId: string,
      providerId?: string,
      providerName?: string
    ): Promise<{ success: boolean; isOffline: boolean }> => {
      const assignedProviderId = providerId || currentUserId;
      const assignedProviderName = providerName || auth?.profile?.full_name || 'Verified Provider';

      const currentOrders = await loadOrdersFromCache();
      const updatedOrders = currentOrders.map((ord) =>
        ord.id === orderId
          ? {
              ...ord,
              status: 'accepted' as JobStatus,
              provider_id: assignedProviderId,
              provider_name: assignedProviderName,
            }
          : ord
      );
      await saveOrdersToCache(updatedOrders);

      let isOffline = true;
      if (isLiveAuthenticated && isUuid(orderId)) {
        try {
          const { data: rpcRes, error } = await supabase.rpc('accept_job_order', {
            p_order_id: orderId,
            p_provider_name: assignedProviderName,
          });

          if (!error && rpcRes?.success !== false) {
            isOffline = false;
            setIsOnline(true);
          } else if (rpcRes?.success === false) {
            // Another provider already claimed it — refresh remote state
            await refreshOrders();
            throw new Error(rpcRes.error || 'Job is no longer available.');
          } else {
            console.warn('Supabase acceptOrder error:', error?.message);
            await addToQueue('ACCEPT_ORDER', {
              orderId,
              providerId: assignedProviderId,
              providerName: assignedProviderName,
            });
          }
        } catch (err: any) {
          if (err?.message?.includes('no longer available')) throw err;
          await addToQueue('ACCEPT_ORDER', {
            orderId,
            providerId: assignedProviderId,
            providerName: assignedProviderName,
          });
        }
      } else if (!isSupabaseConfigured) {
        isOffline = false;
      } else {
        await addToQueue('ACCEPT_ORDER', {
          orderId,
          providerId: assignedProviderId,
          providerName: assignedProviderName,
        });
      }

      return { success: true, isOffline };
    },
    [
      currentUserId,
      auth?.profile?.full_name,
      isOnline,
      isLiveAuthenticated,
      loadOrdersFromCache,
      saveOrdersToCache,
      refreshOrders,
      addToQueue,
    ]
  );

  const declineOrder = useCallback(
    async (orderId: string, providerId?: string): Promise<{ success: boolean; isOffline: boolean }> => {
      const actingProviderId = providerId || currentUserId;
      const currentOrders = await loadOrdersFromCache();
      const updatedOrders = currentOrders.map((ord) => {
        if (ord.id !== orderId) return ord;
        const existing = ord.declined_provider_ids || [];
        if (existing.includes(actingProviderId)) return ord;
        return {
          ...ord,
          declined_provider_ids: [...existing, actingProviderId],
        };
      });
      await saveOrdersToCache(updatedOrders);

      let isOffline = true;
      if (isLiveAuthenticated && isUuid(orderId)) {
        try {
          const { error } = await supabase.rpc('decline_job_order', {
            p_order_id: orderId,
          });
          if (!error) {
            isOffline = false;
            setIsOnline(true);
          } else {
            console.warn('Supabase declineOrder error:', error.message);
            await addToQueue('DECLINE_ORDER', { orderId, providerId: actingProviderId });
          }
        } catch {
          await addToQueue('DECLINE_ORDER', { orderId, providerId: actingProviderId });
        }
      } else if (!isSupabaseConfigured) {
        isOffline = false;
      } else {
        await addToQueue('DECLINE_ORDER', { orderId, providerId: actingProviderId });
      }

      return { success: true, isOffline };
    },
    [currentUserId, isOnline, isLiveAuthenticated, loadOrdersFromCache, saveOrdersToCache, addToQueue]
  );

  const completeOrder = useCallback(
    async (orderId: string, afterPhotoUrl?: string): Promise<{ success: boolean; isOffline: boolean }> => {
      const warrantyExpiry = new Date(Date.now() + 15 * 24 * 60 * 60 * 1000).toISOString();
      const currentOrders = await loadOrdersFromCache();
      const updatedOrders = currentOrders.map((ord) =>
        ord.id === orderId
          ? {
              ...ord,
              status: 'completed' as JobStatus,
              after_photo_url: afterPhotoUrl || ord.after_photo_url,
              warranty_expires_at: ord.warranty_expires_at || warrantyExpiry,
            }
          : ord
      );
      await saveOrdersToCache(updatedOrders);

      let isOffline = true;
      if (isLiveAuthenticated && isUuid(orderId)) {
        try {
          const { data: rpcRes, error } = await supabase.rpc('complete_job_order', {
            p_order_id: orderId,
            p_after_photo_url: afterPhotoUrl || null,
          });
          if (!error && rpcRes?.success !== false) {
            isOffline = false;
            setIsOnline(true);
            auth?.refreshProfile?.();
          } else {
            console.warn('Supabase completeOrder error:', error?.message || rpcRes?.error);
            await addToQueue('COMPLETE_ORDER', { orderId });
          }
        } catch {
          await addToQueue('COMPLETE_ORDER', { orderId });
        }
      } else if (!isSupabaseConfigured) {
        isOffline = false;
      } else {
        await addToQueue('COMPLETE_ORDER', { orderId });
      }

      return { success: true, isOffline };
    },
    [isOnline, isLiveAuthenticated, auth, loadOrdersFromCache, saveOrdersToCache, addToQueue]
  );

  const createService = useCallback(
    async (
      serviceData: Partial<ProviderService>
    ): Promise<{ success: boolean; service: ProviderService; isOffline: boolean }> => {
      const now = new Date().toISOString();
      const newService: ProviderService = {
        id: serviceData.id || `srv-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        provider_id: serviceData.provider_id || currentUserId,
        provider_name: serviceData.provider_name || auth?.profile?.full_name || 'FixMate Verified Pro',
        title: serviceData.title || 'Professional Handyman Service',
        category: serviceData.category || 'General Repair',
        description: serviceData.description || 'Quality repair and maintenance guaranteed.',
        price: serviceData.price || 1500,
        duration: serviceData.duration || '1-2 Hours',
        is_active: serviceData.is_active ?? true,
        created_at: serviceData.created_at || now,
      };

      const currentServices = await loadServicesFromCache();
      const updatedServices = [newService, ...currentServices.filter((s) => s.id !== newService.id)];
      await saveServicesToCache(updatedServices);

      let isOffline = true;
      if (isLiveAuthenticated) {
        try {
          const { error } = await supabase
            .from('provider_services')
            .upsert([newService], { onConflict: 'id' });
          if (!error) {
            isOffline = false;
            setIsOnline(true);
          } else {
            console.warn('Supabase createService error:', error.message);
            await addToQueue('CREATE_SERVICE', newService);
          }
        } catch (err: any) {
          console.warn('Supabase createService exception:', err?.message);
          await addToQueue('CREATE_SERVICE', newService);
        }
      } else if (!isSupabaseConfigured) {
        isOffline = false;
      } else {
        await addToQueue('CREATE_SERVICE', newService);
      }

      return { success: true, service: newService, isOffline };
    },
    [
      currentUserId,
      auth?.profile?.full_name,
      isOnline,
      isLiveAuthenticated,
      loadServicesFromCache,
      saveServicesToCache,
      addToQueue,
    ]
  );

  const toggleService = useCallback(
    async (serviceId: string, requesterId?: string): Promise<{ success: boolean; isOffline: boolean }> => {
      const currentServices = await loadServicesFromCache();
      const existing = currentServices.find((s) => s.id === serviceId);
      if (existing && requesterId && existing.provider_id && existing.provider_id !== requesterId) {
        throw new Error('Unauthorized: You can only edit services you created.');
      }

      let targetService: ProviderService | undefined;
      const updatedServices = currentServices.map((s) => {
        if (s.id === serviceId) {
          targetService = { ...s, is_active: !s.is_active };
          return targetService;
        }
        return s;
      });
      await saveServicesToCache(updatedServices);

      let isOffline = true;
      if (isLiveAuthenticated && targetService) {
        try {
          const { error } = await supabase
            .from('provider_services')
            .update({ is_active: (targetService as ProviderService).is_active })
            .eq('id', serviceId);
          if (!error) {
            isOffline = false;
            setIsOnline(true);
          } else {
            console.warn('Supabase toggleService error:', error.message);
            await addToQueue('TOGGLE_SERVICE', {
              serviceId,
              is_active: (targetService as ProviderService).is_active,
            });
          }
        } catch {
          await addToQueue('TOGGLE_SERVICE', {
            serviceId,
            is_active: (targetService as ProviderService).is_active,
          });
        }
      } else if (!isSupabaseConfigured) {
        isOffline = false;
      } else if (targetService) {
        await addToQueue('TOGGLE_SERVICE', {
          serviceId,
          is_active: (targetService as ProviderService).is_active,
        });
      }

      return { success: true, isOffline };
    },
    [isOnline, isLiveAuthenticated, loadServicesFromCache, saveServicesToCache, addToQueue]
  );

  const deleteService = useCallback(
    async (serviceId: string, requesterId?: string): Promise<{ success: boolean; isOffline: boolean }> => {
      const isAdminUser = auth?.isRoot === true;
      const currentServices = await loadServicesFromCache();
      const existing = currentServices.find((s) => s.id === serviceId);
      if (existing && requesterId && !isAdminUser && existing.provider_id && existing.provider_id !== requesterId) {
        throw new Error('Unauthorized: You can only delete services you created.');
      }

      await markServiceAsDeleted(serviceId);

      const updatedServices = currentServices.filter((s) => s.id !== serviceId);
      await saveServicesToCache(updatedServices);

      let isOffline = true;
      if (isLiveAuthenticated) {
        try {
          const { error } = await supabase
            .from('provider_services')
            .delete()
            .eq('id', serviceId);
          if (!error) {
            isOffline = false;
            setIsOnline(true);
          } else {
            console.warn('Supabase deleteService error:', error.message);
            await addToQueue('DELETE_SERVICE', { serviceId });
          }
        } catch {
          await addToQueue('DELETE_SERVICE', { serviceId });
        }
      } else if (!isSupabaseConfigured) {
        isOffline = false;
      } else {
        await addToQueue('DELETE_SERVICE', { serviceId });
      }

      return { success: true, isOffline };
    },
    [
      auth?.isRoot,
      isOnline,
      isLiveAuthenticated,
      loadServicesFromCache,
      saveServicesToCache,
      markServiceAsDeleted,
      addToQueue,
    ]
  );

  useEffect(() => {
    let isMounted = true;

    async function initialize() {
      setIsLoading(true);
      const online = await checkConnectivity();
      if (isMounted) {
        setIsOnline(online);
        previousOnlineRef.current = online;
      }

      const q = await getQueue();
      if (isMounted) {
        setPendingCount(q.length);
      }

      const cachedOrders = await loadOrdersFromCache();
      if (isMounted) {
        setOrders(cachedOrders);
      }

      const cachedServices = await loadServicesFromCache();
      if (isMounted) {
        setServices(cachedServices);
        setIsLoading(false);
      }

      if (isLiveAuthenticated) {
        if (q.length > 0) {
          await syncNow();
        } else {
          await refreshOrders();
          await refreshServices();
        }
      } else if (isSupabaseConfigured) {
        await refreshServices();
      }
    }

    initialize();

    const interval = setInterval(async () => {
      const online = await checkConnectivity();
      if (!isMounted) return;

      setIsOnline(online);

      const justCameOnline = !previousOnlineRef.current && online;
      previousOnlineRef.current = online;

      if (online && isLiveAuthenticated) {
        const q = await getQueue();
        if (q.length > 0 && (justCameOnline || !isSyncingRef.current)) {
          syncNow();
        }
      }
    }, 12000);

    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [
    currentUserId,
    isLiveAuthenticated,
    checkConnectivity,
    getQueue,
    loadOrdersFromCache,
    loadServicesFromCache,
    refreshOrders,
    refreshServices,
    syncNow,
  ]);

  return (
    <SyncContext.Provider
      value={{
        isOnline,
        pendingCount,
        isLoading,
        orders,
        services,
        syncNow,
        createOrder,
        cancelOrder,
        postponeOrder,
        acceptOrder,
        declineOrder,
        completeOrder,
        createService,
        toggleService,
        deleteService,
        refreshOrders,
        refreshServices,
        clearQueue,
      }}
    >
      {children}
    </SyncContext.Provider>
  );
}

export function useSync(): SyncContextType {
  const context = useContext(SyncContext);
  if (!context) {
    throw new Error('useSync must be used within a SyncProvider');
  }
  return context;
}

export function useSyncedOrders(filterCustomerId?: string) {
  const sync = useSync();

  const filteredOrders = filterCustomerId
    ? sync.orders.filter((o) => o.customer_id === filterCustomerId)
    : sync.orders;

  return {
    orders: filteredOrders,
    allOrders: sync.orders,
    isLoading: sync.isLoading,
    isOnline: sync.isOnline,
    pendingCount: sync.pendingCount,
    createOrder: sync.createOrder,
    cancelOrder: sync.cancelOrder,
    postponeOrder: sync.postponeOrder,
    acceptOrder: sync.acceptOrder,
    declineOrder: sync.declineOrder,
    completeOrder: sync.completeOrder,
    refreshOrders: sync.refreshOrders,
    syncNow: sync.syncNow,
  };
}

export function useSyncedServices(filterProviderId?: string, isRootAdmin = false) {
  const sync = useSync();

  const filteredServices =
    isRootAdmin || !filterProviderId
      ? sync.services
      : sync.services.filter((s) => s.provider_id === filterProviderId);

  return {
    services: filteredServices,
    providerServices: filteredServices,
    allServices: sync.services,
    isLoading: sync.isLoading,
    isOnline: sync.isOnline,
    pendingCount: sync.pendingCount,
    createService: sync.createService,
    toggleService: sync.toggleService,
    deleteService: sync.deleteService,
    refreshServices: sync.refreshServices,
    syncNow: sync.syncNow,
  };
}

export function SyncStatusBadge() {
  const { isOnline, pendingCount } = useSync();
  const { colors, isDark } = useTheme();

  if (isOnline && pendingCount === 0) {
    return null;
  }

  return (
    <View
      style={[
        styles.syncBadge,
        !isOnline
          ? {
              backgroundColor: isDark ? colors.warningLight : '#FFF7ED',
              borderWidth: 1,
              borderColor: isDark ? colors.warning : '#FED7AA',
            }
          : {
              backgroundColor: isDark ? colors.surface : '#EFF6FF',
              borderWidth: 1,
              borderColor: isDark ? colors.primary : '#BFDBFE',
            },
      ]}
    >
      <Ionicons
        name={!isOnline ? 'cloud-offline-outline' : 'sync-outline'}
        size={14}
        color={!isOnline ? colors.warning : colors.primary}
      />
      <Text
        style={[
          styles.syncBadgeText,
          { color: !isOnline ? (isDark ? '#FDE68A' : '#C2410C') : colors.primary },
        ]}
      >
        {!isOnline
          ? `Offline ${pendingCount > 0 ? `(${pendingCount} pending)` : ''}`
          : `Syncing ${pendingCount} pending...`}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  syncBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: BorderRadius.full,
    gap: 4,
    alignSelf: 'flex-start',
  },
  syncBadgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
});

export default useSyncedOrders;
