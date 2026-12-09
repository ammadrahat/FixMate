export type UserRole = 'customer' | 'provider' | 'admin';

export type ApprovalStatus = 'pending' | 'approved' | 'rejected';

export type JobStatus = 'pending' | 'accepted' | 'in_progress' | 'completed' | 'cancelled' | 'postponed';

export type BookingMode = 'express' | 'bidding';

export interface JobBid {
  id: string;
  order_id: string;
  provider_id: string;
  provider_name: string;
  bid_amount: number;
  eta_minutes: number;
  note?: string | null;
  status: 'pending' | 'accepted' | 'rejected';
  created_at: string;
}

export interface JobMessage {
  id: string;
  order_id: string;
  sender_id: string;
  sender_name: string;
  sender_role: string;
  body: string;
  attachment_url?: string | null;
  created_at: string;
}

export interface JobPartsRequest {
  id: string;
  order_id: string;
  provider_id: string;
  part_name: string;
  estimated_cost: number;
  photo_url?: string | null;
  receipt_url?: string | null;
  status: 'pending' | 'approved' | 'rejected';
  created_at: string;
}

export interface JobReview {
  id: string;
  order_id: string;
  customer_id: string;
  provider_id: string;
  rating: number;
  comment?: string | null;
  created_at: string;
}

export interface WarrantyClaim {
  id: string;
  order_id: string;
  customer_id: string;
  provider_id?: string | null;
  reason: string;
  photo_url?: string | null;
  status: 'open' | 'scheduled' | 'resolved' | 'rejected';
  created_at: string;
}

export interface AIDiagnosisResult {
  category: string;
  suggestedTitle: string;
  urgency: 'Emergency' | 'Urgent' | 'Standard';
  likelyPart: string;
  minPricePkr: number;
  maxPricePkr: number;
  advice: string;
  source?: string;
}

export interface ProviderService {
  id: string;
  provider_id: string;
  provider_name?: string;
  title: string;
  category: string;
  description: string;
  price: number;
  duration: string;
  is_active: boolean;
  created_at: string;
}

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  phone?: string | null;
  is_phone_verified?: boolean;
  role: UserRole;
  avatar_url?: string | null;
  address?: string | null;
  city?: string | null;
  expo_push_token?: string | null;
  preferred_language?: 'en' | 'ur';
  is_root?: boolean;
  created_at?: string;
  updated_at?: string;
}


export interface ServiceProvider {
  id: string;
  trade: string;
  experience_years: number;
  bio?: string | null;
  is_available: boolean;
  approval_status: ApprovalStatus;
  rating: number;
  rating_count: number;
  completed_jobs: number;
  hourly_rate?: number;
  cnic_number?: string | null;
  cnic_front_url?: string | null;
  cnic_back_url?: string | null;
  verification_badge?: boolean;
  service_areas?: string[];
  created_at?: string;
  updated_at?: string;
}

export interface ServiceCategory {
  id: string;
  name: string;
  icon: string;
  description: string;
  popularServices: string[];
  color: string;
  bgLight: string;
}

export interface ServiceItem {
  id: string;
  category: string;
  title: string;
  description: string;
  icon: string;
  base_price: number;
  is_active: boolean;
}

export interface JobOrder {
  id: string;
  customer_id: string;
  customer_name?: string;
  customer_phone?: string;
  customer_phone_verified?: boolean;
  provider_id?: string | null;
  provider_name?: string;
  service_title: string;
  category: string;
  status: JobStatus;
  description?: string;
  scheduled_date: string;
  scheduled_label?: string;
  postpone_reason?: string;
  cancel_reason?: string;
  declined_provider_ids?: string[];
  address: string;
  city: string;
  sector?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  amount: number;
  booking_mode?: BookingMode;
  photo_urls?: string[];
  start_otp?: string | null;
  otp_verified_at?: string | null;
  before_photo_url?: string | null;
  after_photo_url?: string | null;
  warranty_expires_at?: string | null;
  customer_rating?: number | null;
  created_at: string;
}

export interface AuthContextType {
  user: any;
  profile: Profile | null;
  providerData: ServiceProvider | null;
  role: UserRole | null;
  session: any;
  isLoading: boolean;
  isMockMode: boolean;
  isPhoneVerified: boolean;
  isRoot: boolean;
  login: (email: string, password: string) => Promise<{ error: Error | null }>;
  signup: (params: {
    fullName: string;
    email: string;
    phone: string;
    password: string;
    role: UserRole;
    city?: string;
    trade?: string;
    experienceYears?: number;
    bio?: string;
    isPhoneVerified?: boolean;
  }) => Promise<{ error: Error | null; needsEmailVerification?: boolean }>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  toggleAvailability: () => Promise<void>;
  setPhoneVerified: (phone: string) => Promise<void>;
  updatePhoneNumber: (phone: string, isVerified?: boolean) => Promise<void>;
  updateAddress: (address: string, city: string) => Promise<void>;
  resetPassword: (email: string) => Promise<{ error: Error | null; message?: string }>;
  requestPasswordReset: (
    identifier: string,
    method?: 'email' | 'phone'
  ) => Promise<{ error: Error | null; message?: string; mockOtp?: string }>;
  confirmPasswordReset: (
    identifier: string,
    token: string,
    newPassword: string,
    method?: 'email' | 'phone'
  ) => Promise<{ error: Error | null; message?: string }>;
  saveSecurityQuestion: (
    question: string,
    answer: string
  ) => Promise<{ error: Error | null }>;
  getSecurityQuestion: (
    email: string
  ) => Promise<{ question: string | null; error: Error | null }>;
  verifySecurityAnswer: (
    email: string,
    answer: string,
    newPassword: string
  ) => Promise<{ error: Error | null; message?: string }>;
  loginWithGoogle: (
    role?: UserRole
  ) => Promise<{ error: Error | null; cancelled?: boolean; inProgress?: boolean }>;
}

