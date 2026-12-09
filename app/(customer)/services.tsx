import React, { useState, useEffect, useMemo } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  Modal,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated';
import { Spacing, BorderRadius, Shadows, ColorsType } from '@/constants/Theme';
import { Header } from '@/components/Header';
import { EmptyState } from '@/components/EmptyState';
import { SERVICE_CATEGORIES, TWIN_CITIES_SECTORS } from '@/constants/Categories';
import { ServiceSpotlightModal } from '@/components/ServiceSpotlightModal';
import { useHaptics } from '@/hooks/useHaptics';
import {
  PAKISTAN_CITIES,
  getStoredCustomCities,
  saveCustomCityToStorage,
  getCityDropdownOptions,
} from '@/constants/Cities';
import { getBookingDateOptions } from '@/constants/BookingDates';
import { DropdownSelect } from '@/components/DropdownSelect';
import { PhoneVerificationModal } from '@/components/PhoneVerificationModal';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { useSyncedOrders, useSyncedServices } from '@/context/SyncContext';
import { JobOrder, BookingMode } from '@/types';


interface ServiceDetail {
  id: string;
  category: string;
  title: string;
  price: string;
  duration: string;
  description: string;
  icon: keyof typeof Ionicons.glyphMap;
  provider_id?: string;
  provider_name?: string;
  isProviderAd?: boolean;
}

function getCategoryIcon(cat: string): keyof typeof Ionicons.glyphMap {
  const lower = (cat || '').toLowerCase();
  if (lower.includes('plumb')) return 'water';
  if (lower.includes('electr')) return 'flash';
  if (lower.includes('carp')) return 'hammer';
  if (lower.includes('paint')) return 'color-palette';
  if (lower.includes('appliance') || lower.includes('ac') || lower.includes('inverter')) return 'snow';
  if (lower.includes('geyser') || lower.includes('heat')) return 'flame';
  if (lower.includes('clean')) return 'sparkles';
  if (lower.includes('pest')) return 'bug';
  if (lower.includes('custom')) return 'camera';
  if (lower.includes('mason') || lower.includes('tile')) return 'grid';
  return 'construct';
}

const ALL_SERVICES: ServiceDetail[] = [
  // Plumbing
  {
    id: 'plumb-1',
    category: 'Plumbing',
    title: 'Water Leak & Tap Repair',
    price: 'Rs. 800',
    duration: '45 mins',
    description: 'Fix leaking faucets, wash basin pipes, angle valves, and mixers.',
    icon: 'water',
  },
  {
    id: 'plumb-2',
    category: 'Plumbing',
    title: 'Water Tank & Motor Repair',
    price: 'Rs. 1,500',
    duration: '1 - 2 hrs',
    description: 'Water pump servicing, automatic float valve, and overhead tank piping.',
    icon: 'speedometer',
  },
  {
    id: 'plumb-3',
    category: 'Plumbing',
    title: 'Bathroom Sanitary Installation',
    price: 'Rs. 2,000',
    duration: '2 - 3 hrs',
    description: 'Complete commode, wash basin, shower set, and Muslim shower fitting.',
    icon: 'construct',
  },

  // Electrical Work
  {
    id: 'elec-1',
    category: 'Electrical Work',
    title: 'Ceiling Fan & Light Installation',
    price: 'Rs. 600',
    duration: '30 mins',
    description: 'Hang ceiling fans, false-ceiling cob lights, fancy chandeliers.',
    icon: 'flash',
  },
  {
    id: 'elec-2',
    category: 'Electrical Work',
    title: 'Short Circuit & Breaker Repair',
    price: 'Rs. 1,200',
    duration: '1 hr',
    description: 'Troubleshoot tripping circuit breakers, burning smells, and sparks.',
    icon: 'warning',
  },
  {
    id: 'elec-3',
    category: 'Electrical Work',
    title: 'UPS & Inverter Wiring',
    price: 'Rs. 2,500',
    duration: '2 hrs',
    description: 'Complete home UPS backup circuit distribution and battery cabling.',
    icon: 'hardware-chip',
  },

  // Masonry
  {
    id: 'mas-1',
    category: 'Masonry',
    title: 'Floor & Wall Tile Repair',
    price: 'Rs. 1,800',
    duration: '2 hrs',
    description: 'Fix cracked or loose ceramic and porcelain tiles with fresh cement mortar.',
    icon: 'grid',
  },
  {
    id: 'mas-2',
    category: 'Masonry',
    title: 'Wall Plaster & Crack Filling',
    price: 'Rs. 1,500',
    duration: '2 - 3 hrs',
    description: 'Repair damaged plaster walls, damp patches, and structural crack filling.',
    icon: 'layers',
  },

  // Carpentry
  {
    id: 'carp-1',
    category: 'Carpentry',
    title: 'Door Lock & Latch Replacement',
    price: 'Rs. 700',
    duration: '30 mins',
    description: 'Install cylindrical locks, mortise handles, deadbolts, and door stoppers.',
    icon: 'lock-closed',
  },
  {
    id: 'carp-2',
    category: 'Carpentry',
    title: 'Furniture Repair & Polish',
    price: 'Rs. 1,400',
    duration: '1 - 2 hrs',
    description: 'Reinforce wobbly dining chairs, beds, drawer slides, and touch-up wood polish.',
    icon: 'hammer',
  },

  // Painting
  {
    id: 'paint-1',
    category: 'Painting',
    title: 'Room Wall Painting (Per Room)',
    price: 'Rs. 4,500',
    duration: '1 day',
    description: 'Double coat premium plastic emulsion paint with putty preparation.',
    icon: 'color-palette',
  },
  {
    id: 'paint-2',
    category: 'Painting',
    title: 'Waterproofing & Seepage Barrier',
    price: 'Rs. 5,500',
    duration: '1 day',
    description: 'Chemical elastomeric coating on roofs and bathroom walls against seepage.',
    icon: 'shield-checkmark',
  },

  // Appliance Repair
  {
    id: 'app-1',
    category: 'Appliance Repair',
    title: 'Inverter AC Service & Gas Top-up',
    price: 'Rs. 2,800',
    duration: '1 hr',
    description: 'Indoor/outdoor coil jet wash, pressure testing, and R410A/R32 gas refill.',
    icon: 'snow',
  },
  {
    id: 'app-2',
    category: 'Appliance Repair',
    title: 'Washing Machine & Fridge Repair',
    price: 'Rs. 1,800',
    duration: '1 - 2 hrs',
    description: 'Repair automatic spinner, pump drain valve, thermostat, and compressor.',
    icon: 'cube',
  },

  // AC & Cooling
  {
    id: 'ac-1',
    category: 'AC & Cooling',
    title: 'Split AC Master Jet Service',
    price: 'Rs. 2,200',
    duration: '1 hr',
    description: 'High-pressure indoor/outdoor coil wash, drain flush, and airflow optimization.',
    icon: 'snow',
  },
  {
    id: 'ac-2',
    category: 'AC & Cooling',
    title: 'R-410A / R-32 Gas Refill & Leak Check',
    price: 'Rs. 3,500',
    duration: '1 - 2 hrs',
    description: 'Nitrogen leak test, flare-nut tightening, vacuuming, and refrigerant top-up.',
    icon: 'snow',
  },
  {
    id: 'ac-3',
    category: 'AC & Cooling',
    title: 'Inverter AC PCB & Error Code Fix',
    price: 'Rs. 2,800',
    duration: '1 - 2 hrs',
    description: 'Diagnose E1/E5/F1 errors, outdoor inverter board repair, and sensor replacement.',
    icon: 'hardware-chip',
  },
  {
    id: 'ac-4',
    category: 'AC & Cooling',
    title: 'AC Indoor Water Leak & Drain Unclog',
    price: 'Rs. 1,200',
    duration: '45 mins',
    description: 'Clear blocked drain tray & pipe to stop indoor dripping on walls.',
    icon: 'water',
  },

  // Geyser & Heating
  {
    id: 'gey-1',
    category: 'Geyser & Heating',
    title: 'Instant Gas Geyser Full Servicing',
    price: 'Rs. 1,500',
    duration: '45 mins',
    description: 'Descaling heat exchanger, igniter cleaning, diaphragm & battery check.',
    icon: 'flame',
  },
  {
    id: 'gey-2',
    category: 'Geyser & Heating',
    title: 'Storage Geyser Thermostat & Element Fix',
    price: 'Rs. 1,800',
    duration: '1 hr',
    description: 'Replace faulty electric heating rod, thermostat cutoff, or safety valve.',
    icon: 'flame',
  },
  {
    id: 'gey-3',
    category: 'Geyser & Heating',
    title: 'Gas Burner & Pilot Valve Calibration',
    price: 'Rs. 1,200',
    duration: '45 mins',
    description: 'Fix low-flame, pilot-off, and gas smell issues safely with leak testing.',
    icon: 'warning',
  },

  // Home Cleaning
  {
    id: 'cln-1',
    category: 'Home Cleaning',
    title: '5-Seater Sofa & Carpet Deep Wash',
    price: 'Rs. 3,000',
    duration: '2 hrs',
    description: 'Foam shampoo extraction, stain removal, and vacuum drying at your home.',
    icon: 'sparkles',
  },
  {
    id: 'cln-2',
    category: 'Home Cleaning',
    title: 'Water Tank Sanitization (Underground + Roof)',
    price: 'Rs. 2,500',
    duration: '2 hrs',
    description: 'Sludge dewatering, high-pressure wall scrub, and food-grade chlorine wash.',
    icon: 'water',
  },
  {
    id: 'cln-3',
    category: 'Home Cleaning',
    title: 'Kitchen Grease & Washroom Deep Clean',
    price: 'Rs. 3,500',
    duration: '3 hrs',
    description: 'Range hood degreasing, tile grout descaling, and glass/chrome sanitization.',
    icon: 'sparkles',
  },

  // Pest Control
  {
    id: 'pst-1',
    category: 'Pest Control',
    title: 'Termite Proofing & Wood Injection',
    price: 'Rs. 4,500',
    duration: '2 - 3 hrs',
    description: 'Odorless anti-termite barrier treatment for wardrobes, doors, and skirting.',
    icon: 'bug',
  },
  {
    id: 'pst-2',
    category: 'Pest Control',
    title: 'Cockroach & Ant Gel Treatment',
    price: 'Rs. 1,800',
    duration: '45 mins',
    description: 'No-evacuation kitchen & cabinet gel baiting safe for kids and pets.',
    icon: 'bug',
  },
  {
    id: 'pst-3',
    category: 'Pest Control',
    title: 'Full Home Bed-Bug & Mosquito Fumigation',
    price: 'Rs. 3,800',
    duration: '2 hrs',
    description: 'Residual mist spray across bedrooms, mattresses, and outdoor lawns.',
    icon: 'shield-checkmark',
  },

  // Custom Job
  {
    id: 'cst-1',
    category: 'Custom Job',
    title: 'Handyman Multi-Task Home Visit',
    price: 'Rs. 1,500',
    duration: '1 - 2 hrs',
    description: 'Curtain rods, TV wall mount, shelf drilling, and odd fixes in one visit.',
    icon: 'camera',
  },
];

export default function CustomerServicesScreen() {
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);
  const params = useLocalSearchParams<{
    category?: string;
    aiTitle?: string;
    aiPrice?: string;
    aiDesc?: string;
    tag?: string;
  }>();
  const { user, profile, isPhoneVerified, setPhoneVerified, isRoot } = useAuth();
  const { createOrder } = useSyncedOrders();
  const { allServices, deleteService } = useSyncedServices();
  const { selection, lightImpact, success } = useHaptics();

  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [activeAttribute, setActiveAttribute] = useState<
    'all' | 'under_1500' | 'express' | 'warranty' | 'verified' | 'saved'
  >('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [bookedServiceIds, setBookedServiceIds] = useState<Set<string>>(new Set());
  const [savedServiceIds, setSavedServiceIds] = useState<Set<string>>(new Set());
  const [spotlightService, setSpotlightService] = useState<ServiceDetail | null>(null);

  // Modal State
  const [modalVisible, setModalVisible] = useState<boolean>(false);
  const [selectedService, setSelectedService] = useState<ServiceDetail | null>(null);
  const [address, setAddress] = useState<string>(profile?.address || '');
  const [city, setCity] = useState<string>(profile?.city || 'Lahore');
  const [preferredDateTime, setPreferredDateTime] = useState<string>(
    'Today - Emergency / ASAP (Within 45-60 Mins)'
  );
  const [customerPhone, setCustomerPhone] = useState<string>('');
  const [phoneModalVisible, setPhoneModalVisible] = useState<boolean>(false);
  const [notes, setNotes] = useState<string>('');
  const [bookingMode, setBookingMode] = useState<BookingMode>('express');
  const [sector, setSector] = useState<string>('');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [photoUrls, setPhotoUrls] = useState<string[]>([]);
  const [locating, setLocating] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [customCities, setCustomCities] = useState<string[]>([]);

  useEffect(() => {
    getStoredCustomCities().then(setCustomCities);
  }, []);

  const handleAddCustomCity = async (newCity: string) => {
    const updated = await saveCustomCityToStorage(newCity);
    setCustomCities(updated);
  };

  const dateOptions = getBookingDateOptions();

  useEffect(() => {
    if (params?.category && typeof params.category === 'string') {
      setSelectedCategory(params.category);
    }
    if (params?.tag && typeof params.tag === 'string') {
      setSearchQuery(params.tag);
    }
    if (params?.aiTitle && typeof params.aiTitle === 'string') {
      const aiSvc: ServiceDetail = {
        id: `ai-${Date.now()}`,
        category: (params.category as string) || 'Custom Job',
        title: params.aiTitle,
        price: params.aiPrice ? `Rs. ${Number(params.aiPrice).toLocaleString()}` : 'Rs. 1,500',
        duration: '45 - 90 mins',
        description: (params.aiDesc as string) || 'AI Diagnosed Repair Request',
        icon: getCategoryIcon((params.category as string) || 'Custom Job'),
      };
      handleOpenBookingModal(aiSvc);
    }
  }, [params?.category, params?.aiTitle]);

  const categories = ['All', ...SERVICE_CATEGORIES.map((c) => c.name)];

  const handleRootDelete = (service: ServiceDetail) => {
    Alert.alert(
      '⚡ Root Superuser Delete',
      `Are you sure you want to delete "${service.title}"? As Root Administrator, this will permanently remove the ad from FixMate.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete as Root',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteService(service.id, 'root');
              Alert.alert('Deleted', 'Service ad has been permanently removed.');
            } catch (e: any) {
              Alert.alert('Error', e?.message || 'Failed to delete service.');
            }
          },
        },
      ]
    );
  };

  const handleOpenBookingModal = (service: ServiceDetail, defaultMode: BookingMode = 'express') => {
    setSelectedService(service);
    setAddress(profile?.address || '');
    setCity(profile?.city || 'Rawalpindi');
    setPreferredDateTime('Today - Emergency / ASAP (Within 45-60 Mins)');
    setCustomerPhone(profile?.phone || '');
    setNotes('');
    setBookingMode(defaultMode);
    setSector('');
    setPhotoUrls([]);
    setModalVisible(true);
  };

  const handleCaptureGps = async () => {
    try {
      setLocating(true);
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Location Permission', 'Allow location access to pin your exact doorstep coordinates.');
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      Alert.alert('GPS Pinned', `Coordinates attached (${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}).`);
    } catch {
      Alert.alert('Location Error', 'Unable to fetch GPS location.');
    } finally {
      setLocating(false);
    }
  };

  const handlePickProblemPhoto = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) return;
      const res = await ImagePicker.launchImageLibraryAsync({ quality: 0.5 });
      if (!res.canceled && res.assets?.[0]?.uri) {
        setPhotoUrls((prev) => [...prev.slice(0, 2), res.assets[0].uri]);
      }
    } catch {
      // Non-fatal
    }
  };

  // Live provider marketplace services combined with default catalog
  const liveProviderAds: ServiceDetail[] = (allServices || [])
    .filter((s) => s.is_active !== false)
    .map((s) => ({
      id: s.id,
      category: s.category,
      title: s.title,
      price: `Rs. ${s.price.toLocaleString()}`,
      duration: s.duration || '1-2 hrs',
      description: s.description,
      icon: getCategoryIcon(s.category),
      provider_id: s.provider_id,
      provider_name: s.provider_name || 'FixMate Verified Pro',
      isProviderAd: true,
    }));

  const allAvailableServices = [...liveProviderAds, ...ALL_SERVICES];

  const toggleSaveService = (serviceId: string) => {
    setSavedServiceIds((prev) => {
      const next = new Set(prev);
      if (next.has(serviceId)) {
        next.delete(serviceId);
      } else {
        next.add(serviceId);
      }
      return next;
    });
  };

  const ATTRIBUTE_FILTERS = [
    { key: 'all' as const, label: 'All Ads', icon: 'apps-outline' as const },
    { key: 'under_1500' as const, label: 'Under Rs. 1,500', icon: 'pricetag-outline' as const },
    { key: 'express' as const, label: '45m Express', icon: 'flash-outline' as const },
    { key: 'warranty' as const, label: '15-Day Warranty', icon: 'shield-checkmark-outline' as const },
    { key: 'verified' as const, label: 'Verified Pros', icon: 'checkmark-done-outline' as const },
    { key: 'saved' as const, label: `Saved (${savedServiceIds.size})`, icon: 'heart-outline' as const },
  ];

  const TRENDING_TAGS = [
    { label: '#ACService', query: 'AC' },
    { label: '#WaterLeak', query: 'Leak' },
    { label: '#Geyser', query: 'Geyser' },
    { label: '#Termite', query: 'Termite' },
    { label: '#UPSWiring', query: 'UPS' },
    { label: '#SofaWash', query: 'Sofa' },
  ];

  const filtered = allAvailableServices.filter((item) => {
    const matchesCategory =
      selectedCategory === 'All' || item.category === selectedCategory;
    const matchesQuery =
      item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
      Boolean(item.provider_name && item.provider_name.toLowerCase().includes(searchQuery.toLowerCase()));

    const numericPrice = parseInt(item.price.replace(/[^0-9]/g, ''), 10) || 0;
    let matchesAttr = true;
    if (activeAttribute === 'under_1500') matchesAttr = numericPrice > 0 && numericPrice <= 1500;
    else if (activeAttribute === 'express') matchesAttr = item.duration.includes('min') || item.duration.includes('1 hr');
    else if (activeAttribute === 'verified') matchesAttr = Boolean(item.isProviderAd);
    else if (activeAttribute === 'saved') matchesAttr = savedServiceIds.has(item.id);

    return matchesCategory && matchesQuery && matchesAttr;
  });


  const handleCloseModal = () => {
    if (isSubmitting) return;
    setModalVisible(false);
    setSelectedService(null);
  };

  const handleConfirmBooking = async () => {
    if (!selectedService) return;

    if (!address.trim()) {
      Alert.alert('Required Field', 'Please enter your service address.');
      return;
    }

    try {
      setIsSubmitting(true);

      const parsedAmount =
        parseInt(selectedService.price.replace(/[^0-9]/g, ''), 10) || 1000;

      const orderData: Partial<JobOrder> = {
        customer_id: user?.id || profile?.id || 'cust-1',
        customer_name: profile?.full_name || 'Valued Customer',
        customer_phone: customerPhone.trim() || profile?.phone || '',
        customer_phone_verified: isPhoneVerified,
        provider_id: selectedService.provider_id || null,
        provider_name: selectedService.provider_name || 'FixMate Verified Pro',
        service_title: selectedService.title,
        category: selectedService.category,
        status: 'pending',
        description: notes.trim()
          ? `${selectedService.description} - Note: ${notes.trim()}`
          : selectedService.description,
        scheduled_date: preferredDateTime.trim() || 'Today, Flexible',
        address: address.trim(),
        city: city.trim() || 'Rawalpindi',
        sector: sector.trim() || undefined,
        latitude: coords?.lat ?? undefined,
        longitude: coords?.lng ?? undefined,
        amount: parsedAmount,
        booking_mode: bookingMode,
        photo_urls: photoUrls,
        created_at: new Date().toISOString(),
      };


      const result = await createOrder(orderData);

      // Track booked status in local session state
      setBookedServiceIds((prev) => new Set(prev).add(selectedService.id));

      setModalVisible(false);

      const isOfflineBooking = result?.isOffline;
      Alert.alert(
        'Booking Confirmed! 🎉',
        isOfflineBooking
          ? `Your booking for "${selectedService.title}" was saved offline and will automatically sync once connected. A verified technician will be assigned shortly.`
          : `Your booking for "${selectedService.title}" has been successfully scheduled. A verified technician will reach out to confirm arrival.`,
        [{ text: 'Great', style: 'default' }]
      );
    } catch (err: any) {
      Alert.alert(
        'Booking Failed',
        err?.message || 'Could not complete the booking request. Please try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <Header title="FixMate Services" subtitle="Browse and book verified home trades" />
      <View style={styles.container}>
        {/* Search Input */}
        <View style={styles.searchBox}>
          <Ionicons
            name="search"
            size={18}
            color={colors.textSecondary}
            style={{ marginRight: 8 }}
          />
          <TextInput
            placeholder="Search specific service or task..."
            placeholderTextColor={colors.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
            style={styles.searchInput}
          />
          {Boolean(searchQuery) && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Ionicons name="close-circle" size={18} color={colors.textMuted} />
            </TouchableOpacity>
          )}
        </View>

        {/* Category Tabs */}
        <View style={styles.categoryScrollWrapper}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.categoryTabs}
          >
            {categories.map((cat) => (
              <TouchableOpacity
                key={cat}
                style={[
                  styles.categoryTab,
                  selectedCategory === cat && styles.categoryTabActive,
                ]}
                onPress={() => {
                  selection();
                  setSelectedCategory(cat);
                }}
              >
                <Text
                  style={[
                    styles.categoryTabText,
                    selectedCategory === cat && styles.categoryTabTextActive,
                  ]}
                >
                  {cat}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* Attribute & Tag Filter Navigation */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8, paddingBottom: 8 }}
        >
          {ATTRIBUTE_FILTERS.map((attr) => {
            const active = activeAttribute === attr.key;
            return (
              <TouchableOpacity
                key={attr.key}
                onPress={() => {
                  selection();
                  setActiveAttribute(attr.key);
                }}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 5,
                  paddingHorizontal: 10,
                  paddingVertical: 6,
                  borderRadius: BorderRadius.full,
                  borderWidth: 1,
                  borderColor: active ? colors.accent : colors.border,
                  backgroundColor: active ? colors.accentLight : colors.surface,
                }}
              >
                <Ionicons
                  name={attr.icon}
                  size={13}
                  color={active ? colors.accent : colors.textSecondary}
                />
                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: '700',
                    color: active ? colors.accent : colors.textSecondary,
                  }}
                >
                  {attr.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Trending #Tags Strip */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 6, paddingBottom: 10 }}
        >
          {TRENDING_TAGS.map((tag) => {
            const isTagActive = searchQuery.toLowerCase() === tag.query.toLowerCase();
            return (
              <TouchableOpacity
                key={tag.label}
                onPress={() => {
                  lightImpact();
                  setSearchQuery(isTagActive ? '' : tag.query);
                }}
                style={{
                  paddingHorizontal: 9,
                  paddingVertical: 4,
                  borderRadius: BorderRadius.sm,
                  backgroundColor: isTagActive ? colors.primary : colors.background,
                  borderWidth: 1,
                  borderColor: isTagActive ? colors.primary : colors.border,
                }}
              >
                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: '700',
                    color: isTagActive ? '#FFFFFF' : colors.primary,
                  }}
                >
                  {tag.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Custom Job & Bidding Banner */}
        <TouchableOpacity
          onPress={() =>
            handleOpenBookingModal(
              {
                id: `custom-${Date.now()}`,
                category: 'Custom Job',
                title: 'Custom Repair / Multi-Trade Task',
                price: 'Rs. 1,500',
                duration: 'Flexible',
                description: 'Describe your custom job and receive competitive bids from verified local Ustads.',
                icon: 'camera',
              },
              'bidding'
            )
          }
          style={[
            styles.searchBox,
            {
              backgroundColor: isDark ? '#1E293B' : '#EEF2FF',
              borderColor: colors.primary,
              justifyContent: 'space-between',
              marginBottom: Spacing.sm,
            },
          ]}
          activeOpacity={0.85}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
            <Ionicons name="pricetags" size={18} color={colors.primary} />
            <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }} numberOfLines={1}>
              Custom Job? Post & Get Competitive Ustad Bids
            </Text>
          </View>
          <Ionicons name="arrow-forward-circle" size={20} color={colors.primary} />
        </TouchableOpacity>

        {/* Service Cards List */}
        <ScrollView
          contentContainerStyle={styles.listContainer}
          showsVerticalScrollIndicator={false}
        >
          {filtered.length === 0 ? (
            <EmptyState
              icon="search-outline"
              title="No services found"
              description="We couldn't find any services matching your filter criteria. Try resetting your search or choosing another category."
              actionTitle="Show All Services"
              onActionPress={() => {
                setSelectedCategory('All');
                setSearchQuery('');
              }}
            />
          ) : (
            filtered.map((service, idx) => {
              const isBooked = bookedServiceIds.has(service.id);
              const isSaved = savedServiceIds.has(service.id);

              return (
                <Animated.View
                  key={service.id}
                  entering={FadeInDown.delay(Math.min(idx, 8) * 35).springify().damping(18)}
                  layout={LinearTransition.springify().damping(18)}
                  style={[styles.serviceCard, Shadows.card]}
                >
                  <TouchableOpacity
                    activeOpacity={0.9}
                    onPress={() => {
                      lightImpact();
                      setSpotlightService(service);
                    }}
                  >
                  <View style={styles.serviceHeader}>
                    <View style={styles.serviceIconCircle}>
                      <Ionicons name={service.icon} size={22} color={colors.primary} />
                    </View>
                    <View style={styles.serviceMeta}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Text style={[styles.serviceTitle, { flex: 1 }]}>{service.title}</Text>
                        <TouchableOpacity
                          onPress={() => {
                            success();
                            toggleSaveService(service.id);
                          }}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        >
                          <Ionicons
                            name={isSaved ? 'heart' : 'heart-outline'}
                            size={18}
                            color={isSaved ? colors.danger : colors.textMuted}
                          />
                        </TouchableOpacity>
                      </View>
                      <View style={styles.tagRow}>
                        <View style={styles.categoryPill}>
                          <Text style={styles.categoryPillText}>{service.category}</Text>
                        </View>
                        <View style={styles.durationPill}>
                          <Ionicons
                            name="time-outline"
                            size={12}
                            color={colors.textSecondary}
                          />
                          <Text style={styles.durationText}>{service.duration}</Text>
                        </View>
                        <View style={styles.providerBadge}>
                          <Ionicons
                            name="shield-checkmark-outline"
                            size={11}
                            color={isDark ? '#6EE7B7' : '#15803D'}
                          />
                          <Text style={styles.providerBadgeText}>15-Day Warranty</Text>
                        </View>
                        {service.isProviderAd && (
                          <View style={styles.providerBadge}>
                            <Ionicons
                              name="shield-checkmark"
                              size={11}
                              color={isDark ? '#6EE7B7' : '#15803D'}
                            />
                            <Text style={styles.providerBadgeText} numberOfLines={1}>
                              {service.provider_name || 'Verified Pro'}
                            </Text>
                          </View>
                        )}
                      </View>
                    </View>
                  </View>

                  <Text style={styles.serviceDesc}>{service.description}</Text>
                  </TouchableOpacity>

                  <View style={styles.serviceFooter}>
                    <View>
                      <Text style={styles.priceLabel}>Starting from</Text>
                      <Text style={styles.priceValue}>{service.price}</Text>
                    </View>
                    <View style={styles.footerActionsRow}>
                      {isRoot && (
                        <TouchableOpacity
                          style={styles.rootCatalogDeleteBtn}
                          onPress={() => handleRootDelete(service)}
                          activeOpacity={0.7}
                        >
                          <Ionicons name="trash-outline" size={14} color={isDark ? '#E9D5FF' : '#7E22CE'} />
                          <Text style={styles.rootCatalogDeleteText}>Delete (Root)</Text>
                        </TouchableOpacity>
                      )}
                      <TouchableOpacity
                        style={[
                          styles.bookButton,
                          isBooked && styles.bookedButton,
                        ]}
                        onPress={() => {
                          if (isBooked) {
                            Alert.alert(
                              'Already Booked',
                              `You have already placed a booking for "${service.title}". You can view its progress in the My Orders tab.`,
                              [
                                { text: 'Book Another', onPress: () => handleOpenBookingModal(service) },
                                { text: 'OK', style: 'cancel' },
                              ]
                            );
                          } else {
                            handleOpenBookingModal(service);
                          }
                        }}
                        activeOpacity={0.8}
                      >
                        <Text style={styles.bookButtonText}>
                          {isBooked ? '✓ Booked' : 'Book Now'}
                        </Text>
                        <Ionicons
                          name={isBooked ? 'checkmark-circle' : 'calendar-outline'}
                          size={15}
                          color="#FFFFFF"
                        />
                      </TouchableOpacity>
                    </View>
                  </View>
                </Animated.View>
              );
            })
          )}
        </ScrollView>
      </View>

      {/* Booking Form Modal */}
      <Modal
        visible={modalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={handleCloseModal}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalOverlay}
        >
          <View style={styles.modalBackdrop}>
            <TouchableOpacity
              style={StyleSheet.absoluteFill}
              onPress={handleCloseModal}
              disabled={isSubmitting}
            />
            <View style={[styles.modalContent, Shadows.modal]}>
              {/* Modal Header */}
              <View style={styles.modalHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.modalHeaderTitle}>Book Service</Text>
                  {selectedService && (
                    <Text style={styles.modalHeaderSubtitle} numberOfLines={1}>
                      {selectedService.title} ({selectedService.price})
                    </Text>
                  )}
                </View>
                <TouchableOpacity
                  onPress={handleCloseModal}
                  disabled={isSubmitting}
                  style={styles.closeButton}
                >
                  <Ionicons name="close" size={22} color={colors.textSecondary} />
                </TouchableOpacity>
              </View>

              <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.modalScrollBody}
              >
                {/* Selected Service Badge */}
                {selectedService && (
                  <View style={styles.selectedServiceBanner}>
                    <View style={styles.bannerIconBox}>
                      <Ionicons
                        name={selectedService.icon}
                        size={20}
                        color={colors.primary}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.bannerCategory}>
                        {selectedService.category} • {selectedService.duration}
                      </Text>
                      <Text style={styles.bannerTitle}>
                        {selectedService.title}
                      </Text>
                      <Text style={styles.bannerPrice}>
                        Standard Base: {selectedService.price}
                      </Text>
                    </View>
                  </View>
                )}

                {/* Hybrid Dispatch Mode: Express vs Get Bids */}
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Dispatch Mode</Text>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <TouchableOpacity
                      onPress={() => setBookingMode('express')}
                      style={[
                        styles.textInput,
                        {
                          flex: 1,
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 6,
                          borderColor: bookingMode === 'express' ? colors.primary : colors.border,
                          backgroundColor:
                            bookingMode === 'express' ? (isDark ? '#1E3A8A' : '#DBEAFE') : colors.surface,
                        },
                      ]}
                    >
                      <Ionicons name="flash" size={15} color={colors.primary} />
                      <Text style={{ fontSize: 12, fontWeight: '800', color: colors.text }}>
                        45m Express
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => setBookingMode('bidding')}
                      style={[
                        styles.textInput,
                        {
                          flex: 1,
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 6,
                          borderColor: bookingMode === 'bidding' ? colors.accent : colors.border,
                          backgroundColor:
                            bookingMode === 'bidding' ? (isDark ? '#3B0764' : '#FEF3C7') : colors.surface,
                        },
                      ]}
                    >
                      <Ionicons name="pricetags" size={15} color={colors.accent} />
                      <Text style={{ fontSize: 12, fontWeight: '800', color: colors.text }}>
                        Get Ustad Bids
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>

                {/* Field: Address + GPS Pin */}
                <View style={styles.fieldGroup}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={styles.fieldLabel}>
                      Service Address <Text style={styles.requiredStar}>*</Text>
                    </Text>
                    <TouchableOpacity
                      onPress={handleCaptureGps}
                      style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
                      disabled={locating}
                    >
                      <Ionicons name="navigate" size={13} color={colors.primary} />
                      <Text style={{ fontSize: 12, fontWeight: '700', color: colors.primary }}>
                        {locating ? 'Locating...' : coords ? 'GPS Pinned ✓' : 'Pin My GPS'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                  <TextInput
                    style={styles.textInput}
                    placeholder="e.g. House 42, Street 5, Chaklala Scheme 3"
                    placeholderTextColor={colors.textMuted}
                    value={address}
                    onChangeText={setAddress}
                  />
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 6 }}>
                    <View style={{ flexDirection: 'row', gap: 6 }}>
                      {TWIN_CITIES_SECTORS.slice(0, 6).map((sec) => (
                        <TouchableOpacity
                          key={sec}
                          onPress={() => setSector(sec)}
                          style={{
                            paddingHorizontal: 10,
                            paddingVertical: 5,
                            borderRadius: BorderRadius.full,
                            borderWidth: 1,
                            borderColor: sector === sec ? colors.primary : colors.border,
                            backgroundColor: sector === sec ? colors.primary : colors.surface,
                          }}
                        >
                          <Text
                            style={{
                              fontSize: 11,
                              fontWeight: '600',
                              color: sector === sec ? '#FFFFFF' : colors.textSecondary,
                            }}
                          >
                            {sec}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </ScrollView>
                </View>

                {/* Problem Photos */}
                <View style={styles.fieldGroup}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={styles.fieldLabel}>Problem Photos (Optional)</Text>
                    <TouchableOpacity onPress={handlePickProblemPhoto}>
                      <Text style={{ fontSize: 12, fontWeight: '700', color: colors.primary }}>
                        + Add Photo ({photoUrls.length}/3)
                      </Text>
                    </TouchableOpacity>
                  </View>
                  {photoUrls.length > 0 && (
                    <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
                      {photoUrls.map((uri, i) => (
                        <Image
                          key={i}
                          source={{ uri }}
                          style={{ width: 56, height: 56, borderRadius: BorderRadius.sm }}
                        />
                      ))}
                    </View>
                  )}
                </View>

                {/* Field: City (Drag Down Menu) */}
                <DropdownSelect
                  label="Service City"
                  required
                  value={city}
                  onSelect={setCity}
                  options={getCityDropdownOptions(customCities).map((c) => ({
                    id: c.id,
                    label: c.name,
                    sublabel: c.province,
                    badge: c.isPopular ? 'Popular' : undefined,
                  }))}
                  onAddCustomOption={handleAddCustomCity}
                  placeholder="Select city from menu..."
                  icon="location-outline"
                  searchable
                  searchPlaceholder="Search city (e.g. Lahore, Karachi, Islamabad...)"
                  allowCustomInput
                  customInputPlaceholder="Type custom city name (e.g. Mianwali, Gujrat...)"
                  notInListLabel="➕ Not in the list? (Add custom city)"
                  helperText="Technicians are active across all major & custom added cities of Pakistan."
                />

                {/* Field: Preferred Date & Time (Drag Down Menu) */}
                <DropdownSelect
                  label="Preferred Date & Time"
                  required
                  value={preferredDateTime}
                  onSelect={setPreferredDateTime}
                  options={dateOptions.map((d) => ({
                    id: d.id,
                    label: d.label,
                    badge: d.badge,
                  }))}
                  placeholder="Choose convenient date & time slot..."
                  icon="calendar-outline"
                  allowCustomInput
                  customInputPlaceholder="Enter custom date & time (e.g. Tomorrow 3:00 PM)..."
                  helperText="Emergency bookings arrive within 45-60 mins."
                />

                {/* Field: Contact Phone & Free Verification */}
                <View style={styles.fieldGroup}>
                  <View style={styles.phoneLabelRow}>
                    <Text style={styles.fieldLabel}>Contact Phone Number</Text>
                    {isPhoneVerified ? (
                      <View style={styles.verifiedBadge}>
                        <Ionicons name="shield-checkmark" size={13} color={isDark ? '#6EE7B7' : '#15803D'} />
                        <Text style={styles.verifiedBadgeText}>Verified</Text>
                      </View>
                    ) : (
                      <TouchableOpacity
                        style={styles.verifyBtn}
                        onPress={() => setPhoneModalVisible(true)}
                        activeOpacity={0.8}
                      >
                        <Ionicons
                          name="checkmark-circle-outline"
                          size={13}
                          color={colors.primary}
                        />
                        <Text style={styles.verifyBtnText}>Verify Free (OTP)</Text>
                      </TouchableOpacity>
                    )}
                  </View>

                  <View style={styles.phoneInputRow}>
                    <TextInput
                      style={[styles.textInput, { flex: 1 }]}
                      placeholder="+92 300 1234567"
                      placeholderTextColor={colors.textMuted}
                      value={customerPhone}
                      onChangeText={setCustomerPhone}
                      keyboardType="phone-pad"
                    />
                    {!isPhoneVerified && (
                      <TouchableOpacity
                        style={styles.inlineVerifyBtn}
                        onPress={() => setPhoneModalVisible(true)}
                        activeOpacity={0.7}
                      >
                        <Text style={styles.inlineVerifyBtnText}>Verify</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                  {!isPhoneVerified && (
                    <Text style={styles.phoneHint}>
                      ✨ Verified customer requests receive prioritized technician responses.
                    </Text>
                  )}
                </View>


                {/* Field: Optional Notes */}
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Optional Notes</Text>
                  <TextInput
                    style={[styles.textInput, styles.textArea]}
                    placeholder="Mention specific issues, gate instructions, or details..."
                    placeholderTextColor={colors.textMuted}
                    value={notes}
                    onChangeText={setNotes}
                    multiline
                    numberOfLines={3}
                  />
                </View>

                {/* Action Buttons */}
                <View style={styles.modalActions}>
                  <TouchableOpacity
                    style={styles.cancelModalButton}
                    onPress={handleCloseModal}
                    disabled={isSubmitting}
                  >
                    <Text style={styles.cancelModalButtonText}>Cancel</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.confirmModalButton,
                      isSubmitting && { opacity: 0.7 },
                    ]}
                    onPress={handleConfirmBooking}
                    disabled={isSubmitting}
                  >
                    {isSubmitting ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <>
                        <Text style={styles.confirmModalButtonText}>
                          Confirm Booking
                        </Text>
                        <Ionicons
                          name="arrow-forward"
                          size={16}
                          color="#FFFFFF"
                        />
                      </>
                    )}
                  </TouchableOpacity>
                </View>
              </ScrollView>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Free Phone Number Verification Modal */}
      <PhoneVerificationModal
        visible={phoneModalVisible}
        initialPhone={customerPhone || profile?.phone || ''}
        onClose={() => setPhoneModalVisible(false)}
        onSuccess={(verifiedNumber) => {
          setCustomerPhone(verifiedNumber);
          setPhoneVerified(verifiedNumber);
          Alert.alert(
            'Phone Verified! 🎉',
            `Your number ${verifiedNumber} has been successfully verified. Priority booking is now active.`
          );
        }}
      />

      <ServiceSpotlightModal
        visible={Boolean(spotlightService)}
        service={spotlightService}
        allServices={filtered}
        isSaved={spotlightService ? savedServiceIds.has(spotlightService.id) : false}
        onToggleSave={toggleSaveService}
        onSelectService={(svc) => setSpotlightService(svc)}
        onBook={(svc) => handleOpenBookingModal(svc)}
        onClose={() => setSpotlightService(null)}
      />
    </SafeAreaView>
  );
}


const createStyles = (colors: ColorsType, isDark: boolean) =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: colors.surface,
    },
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    searchBox: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surface,
      marginHorizontal: Spacing.md,
      marginTop: Spacing.md,
      marginBottom: Spacing.xs,
      paddingHorizontal: Spacing.md,
      height: 44,
      borderRadius: BorderRadius.md,
      borderWidth: 1,
      borderColor: colors.border,
    },
    searchInput: {
      flex: 1,
      fontSize: 14,
      color: colors.text,
    },
    categoryScrollWrapper: {
      backgroundColor: colors.surface,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      paddingVertical: Spacing.sm,
    },
    categoryTabs: {
      paddingHorizontal: Spacing.md,
      gap: 8,
    },
    categoryTab: {
      paddingHorizontal: 14,
      paddingVertical: 7,
      borderRadius: BorderRadius.full,
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.border,
    },
    categoryTabActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    categoryTabText: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.textSecondary,
    },
    categoryTabTextActive: {
      color: '#FFFFFF',
      fontWeight: '700',
    },
    listContainer: {
      padding: Spacing.md,
      paddingBottom: Spacing.xl,
    },
    serviceCard: {
      backgroundColor: colors.surface,
      borderRadius: BorderRadius.lg,
      padding: Spacing.md,
      marginBottom: Spacing.md,
      borderWidth: 1,
      borderColor: colors.border,
    },
    serviceHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: Spacing.xs,
    },
    serviceIconCircle: {
      width: 44,
      height: 44,
      borderRadius: BorderRadius.md,
      backgroundColor: colors.accentLight,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: Spacing.md,
    },
    serviceMeta: {
      flex: 1,
    },
    serviceTitle: {
      fontSize: 15,
      fontWeight: '700',
      color: colors.text,
    },
    tagRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      marginTop: 4,
      gap: 8,
    },
    categoryPill: {
      backgroundColor: colors.background,
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: BorderRadius.xs,
    },
    categoryPillText: {
      fontSize: 11,
      color: colors.textSecondary,
      fontWeight: '500',
    },
    durationPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
    },
    durationText: {
      fontSize: 11,
      color: colors.textSecondary,
    },
    providerBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
      backgroundColor: colors.successLight,
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: BorderRadius.xs,
    },
    providerBadgeText: {
      fontSize: 10,
      fontWeight: '700',
      color: isDark ? '#6EE7B7' : '#15803D',
      maxWidth: 120,
    },
    serviceDesc: {
      fontSize: 13,
      color: colors.textSecondary,
      lineHeight: 18,
      marginVertical: Spacing.sm,
    },
    serviceFooter: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginTop: Spacing.xs,
      paddingTop: Spacing.sm,
      borderTopWidth: 1,
      borderTopColor: colors.divider,
    },
    priceLabel: {
      fontSize: 10,
      color: colors.textSecondary,
      textTransform: 'uppercase',
      fontWeight: '600',
    },
    priceValue: {
      fontSize: 16,
      fontWeight: '800',
      color: colors.primary,
    },
    footerActionsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    rootCatalogDeleteBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: isDark ? '#3B0764' : '#FAF5FF',
      borderWidth: 1,
      borderColor: isDark ? '#7E22CE' : '#D8B4FE',
      paddingHorizontal: 10,
      paddingVertical: 8,
      borderRadius: BorderRadius.md,
    },
    rootCatalogDeleteText: {
      fontSize: 12,
      fontWeight: '700',
      color: isDark ? '#E9D5FF' : '#7E22CE',
    },
    bookButton: {
      backgroundColor: colors.primary,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 16,
      paddingVertical: 9,
      borderRadius: BorderRadius.md,
    },
    bookedButton: {
      backgroundColor: colors.success,
    },
    bookButtonText: {
      color: '#FFFFFF',
      fontSize: 13,
      fontWeight: '700',
    },
    modalOverlay: {
      flex: 1,
    },
    modalBackdrop: {
      flex: 1,
      backgroundColor: colors.modalBackdrop,
      justifyContent: 'flex-end',
    },
    modalContent: {
      backgroundColor: colors.surface,
      borderTopLeftRadius: BorderRadius.xl,
      borderTopRightRadius: BorderRadius.xl,
      maxHeight: '85%',
      paddingBottom: Platform.OS === 'ios' ? 34 : Spacing.md,
    },
    modalHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: Spacing.lg,
      paddingTop: Spacing.lg,
      paddingBottom: Spacing.md,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    modalHeaderTitle: {
      fontSize: 18,
      fontWeight: '800',
      color: colors.text,
    },
    modalHeaderSubtitle: {
      fontSize: 13,
      color: colors.textSecondary,
      marginTop: 2,
    },
    closeButton: {
      padding: 6,
      borderRadius: BorderRadius.full,
      backgroundColor: colors.background,
    },
    modalScrollBody: {
      paddingHorizontal: Spacing.lg,
      paddingTop: Spacing.md,
      paddingBottom: Spacing.lg,
    },
    selectedServiceBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.accentLight,
      padding: Spacing.md,
      borderRadius: BorderRadius.md,
      marginBottom: Spacing.md,
      gap: 12,
    },
    bannerIconBox: {
      width: 40,
      height: 40,
      borderRadius: BorderRadius.sm,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    bannerCategory: {
      fontSize: 11,
      fontWeight: '600',
      color: isDark ? '#BAE6FD' : colors.accent,
      textTransform: 'uppercase',
    },
    bannerTitle: {
      fontSize: 14,
      fontWeight: '700',
      color: colors.text,
    },
    bannerPrice: {
      fontSize: 12,
      fontWeight: '600',
      color: isDark ? '#E0F2FE' : colors.primary,
      marginTop: 2,
    },
    fieldGroup: {
      marginBottom: Spacing.md,
    },
    fieldLabel: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.text,
      marginBottom: 6,
    },
    requiredStar: {
      color: colors.danger,
    },
    textInput: {
      backgroundColor: colors.inputBackground,
      borderWidth: 1,
      borderColor: colors.inputBorder,
      borderRadius: BorderRadius.md,
      paddingHorizontal: Spacing.md,
      paddingVertical: 10,
      fontSize: 14,
      color: colors.text,
    },
    textArea: {
      height: 72,
      textAlignVertical: 'top',
      paddingTop: 10,
    },
    modalActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      marginTop: Spacing.sm,
    },
    cancelModalButton: {
      flex: 1,
      paddingVertical: 12,
      borderRadius: BorderRadius.md,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      backgroundColor: colors.background,
    },
    cancelModalButtonText: {
      fontSize: 14,
      fontWeight: '700',
      color: colors.textSecondary,
    },
    confirmModalButton: {
      flex: 2,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      paddingVertical: 12,
      borderRadius: BorderRadius.md,
      backgroundColor: colors.primary,
    },
    confirmModalButtonText: {
      fontSize: 14,
      fontWeight: '700',
      color: '#FFFFFF',
    },
    phoneLabelRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 6,
    },
    verifiedBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: colors.successLight,
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: BorderRadius.full,
    },
    verifiedBadgeText: {
      fontSize: 11,
      fontWeight: '700',
      color: isDark ? '#6EE7B7' : '#15803D',
    },
    verifyBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: colors.accentLight,
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: BorderRadius.full,
      borderWidth: 1,
      borderColor: colors.primary,
    },
    verifyBtnText: {
      fontSize: 11,
      fontWeight: '700',
      color: isDark ? '#E0F2FE' : colors.primary,
    },
    phoneInputRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    inlineVerifyBtn: {
      backgroundColor: colors.primary,
      paddingHorizontal: 12,
      height: 44,
      borderRadius: BorderRadius.md,
      justifyContent: 'center',
      alignItems: 'center',
    },
    inlineVerifyBtnText: {
      color: '#FFFFFF',
      fontSize: 12,
      fontWeight: '700',
    },
    phoneHint: {
      fontSize: 11,
      color: isDark ? '#6EE7B7' : '#15803D',
      marginTop: 4,
      fontWeight: '500',
    },
  });

