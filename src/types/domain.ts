export type TemplateCode = 'urban' | 'classic' | 'modern';

export interface PublicService {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  price: number;
  duration_minutes: number;
}

export interface PublicBarber {
  id: string;
  name: string;
  photo_url: string | null;
  bio: string | null;
  specialty: string | null;
  service_ids: string[];
}

export type ColorPreset = 'custom' | 'onyx' | 'ember' | 'sand' | 'forest' | 'indigo';

export interface PublicTenantContent {
  hero_title: string | null;
  hero_subtitle: string | null;
  hero_cta_label: string | null;
  hero_secondary_image_url: string | null;
  about_title: string | null;
  about_body: string | null;
  services_title: string | null;
  services_subtitle: string | null;
  team_title: string | null;
  team_subtitle: string | null;
  booking_title: string | null;
  booking_subtitle: string | null;
}

export interface PublicTenantSeo {
  title: string | null;
  description: string | null;
  og_image_url: string | null;
  favicon_url: string | null;
}

export interface PublicTenant {
  id: string;
  slug: string;
  name: string;
  timezone: string;
  currency: string;
  template: { id: string; code: TemplateCode; name: string; version: number };
  branding: {
    tagline: string | null;
    description: string | null;
    logo_url: string | null;
    hero_image_url: string | null;
    primary_color: string;
    accent_color: string;
    color_preset: ColorPreset;
  };
  content: PublicTenantContent;
  seo: PublicTenantSeo;
  contact: {
    phone: string | null;
    whatsapp: string | null;
    email: string | null;
    address: string | null;
    city: string | null;
    department: string | null;
    latitude: number | null;
    longitude: number | null;
    google_maps_url: string | null;
    instagram_url: string | null;
    facebook_url: string | null;
    tiktok_url: string | null;
    youtube_url: string | null;
    website_url: string | null;
  };
  booking: {
    slot_interval_minutes: number;
    booking_horizon_days: number;
    minimum_notice_minutes: number;
  };
  services: PublicService[];
  barbers: PublicBarber[];
  hours: Array<{ weekday: number; opens_at: string; closes_at: string }>;
  media: Array<{
    kind: string;
    url: string;
    alt: string | null;
    sort_order: number;
  }>;
}

export interface OnboardingStep {
  key: string;
  label: string;
  required: boolean;
  done: boolean;
  route: string;
}

export interface OnboardingState {
  barberia_id: string;
  tenant_status: string;
  is_published: boolean;
  onboarding_completed_at: string | null;
  steps: OnboardingStep[];
  required_total: number;
  required_done: number;
  optional_done: number;
  ready_to_publish: boolean;
  pending: string[];
}

export interface TenantMedia {
  id: string;
  barberia_id: string;
  kind: 'logo' | 'hero' | 'gallery' | 'barber';
  public_url: string;
  alt_text: string | null;
  sort_order: number;
  is_active: boolean;
}

export interface AvailableSlot {
  barber_id: string;
  barber_name: string;
  starts_at: string;
  ends_at: string;
}

export type MembershipRole = 'owner' | 'admin_barberia' | 'barber' | 'receptionist' | 'viewer';

export interface TenantMembership {
  barberia_id: string;
  role: MembershipRole;
  barberias: {
    id: string;
    name: string;
    slug: string;
    timezone: string;
    currency: string;
  };
}

export interface AdminService extends PublicService {
  barberia_id: string;
  is_active: boolean;
  sort_order: number;
}

export interface AdminBarber extends Omit<PublicBarber, 'service_ids'> {
  barberia_id: string;
  profile_id: string | null;
  is_active: boolean;
  sort_order: number;
}

export interface Appointment {
  id: string;
  barberia_id: string;
  appointment_number: string;
  customer_id: string;
  service_id: string;
  barber_id: string;
  customer_name_snapshot: string;
  customer_phone_snapshot: string;
  service_name_snapshot: string;
  barber_name_snapshot: string;
  price_snapshot: number;
  duration_minutes_snapshot: number;
  starts_at: string;
  ends_at: string;
  status: 'pending' | 'confirmed' | 'attended' | 'cancelled' | 'no_show';
  customer_notes: string | null;
}
