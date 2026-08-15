import { supabase } from '../../lib/supabase';
import type {
  ColorPreset,
  MembershipRole,
  OnboardingState,
  TemplateCode,
  TenantMedia,
} from '../../types/domain';

export interface TenantSettingsRow {
  barberia_id: string;
  template_id: string;
  tagline: string | null;
  description: string | null;
  logo_url: string | null;
  hero_image_url: string | null;
  primary_color: string;
  accent_color: string;
  color_preset: ColorPreset;
  contact_phone: string | null;
  whatsapp_phone: string | null;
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
  seo_title: string | null;
  seo_description: string | null;
  og_image_url: string | null;
  favicon_url: string | null;
  slot_interval_minutes: number;
  booking_horizon_days: number;
  minimum_notice_minutes: number;
  is_published: boolean;
  onboarding_completed_at: string | null;
}

export interface TemplateRow {
  id: string;
  code: TemplateCode;
  name: string;
  description: string | null;
}

export interface DomainRow {
  id: string;
  hostname: string;
  kind: 'subdomain' | 'custom';
  status: 'pending' | 'verified' | 'active' | 'failed';
  is_primary: boolean;
}

export async function loadTenantSettings(barberiaId: string) {
  const [settings, templates, domains] = await Promise.all([
    supabase.from('barberia_settings').select('*').eq('barberia_id', barberiaId).single(),
    supabase
      .from('templates')
      .select('id,code,name,description')
      .eq('is_active', true)
      .order('code'),
    supabase
      .from('barberia_domains')
      .select('id,hostname,kind,status,is_primary')
      .eq('barberia_id', barberiaId)
      .order('is_primary', { ascending: false })
      .order('hostname'),
  ]);

  const error = settings.error || templates.error || domains.error;
  if (error) throw error;

  return {
    settings: settings.data as TenantSettingsRow,
    templates: templates.data as TemplateRow[],
    domains: domains.data as DomainRow[],
  };
}

export async function updateTenantSettings(
  barberiaId: string,
  values: Partial<TenantSettingsRow>,
): Promise<void> {
  const { error } = await supabase
    .from('barberia_settings')
    .update(values)
    .eq('barberia_id', barberiaId);
  if (error) throw error;
}

/** El cambio de template pasa por una RPC acotada que sólo toca `template_id`. */
export async function setTemplate(barberiaId: string, code: TemplateCode) {
  const { data, error } = await supabase.rpc('set_barberia_template', {
    p_barberia_id: barberiaId,
    p_template_code: code,
  });
  if (error) throw error;
  return data as { barberia_id: string; previous_template: string; template: string };
}

export async function loadOnboardingState(barberiaId: string): Promise<OnboardingState> {
  const { data, error } = await supabase.rpc('get_barberia_onboarding_status', {
    p_barberia_id: barberiaId,
  });
  if (error) throw error;
  return data as OnboardingState;
}

export async function setPublication(
  barberiaId: string,
  isPublished: boolean,
): Promise<OnboardingState> {
  const { data, error } = await supabase.rpc('set_barberia_publication', {
    p_barberia_id: barberiaId,
    p_is_published: isPublished,
  });
  if (error) throw error;
  return data as OnboardingState;
}

export async function loadMedia(barberiaId: string): Promise<TenantMedia[]> {
  const { data, error } = await supabase
    .from('barberia_media')
    .select('id,barberia_id,kind,public_url,alt_text,sort_order,is_active')
    .eq('barberia_id', barberiaId)
    .order('kind')
    .order('sort_order');
  if (error) throw error;
  return data as TenantMedia[];
}

export async function addMedia(input: {
  barberiaId: string;
  kind: TenantMedia['kind'];
  publicUrl: string;
  altText: string | null;
  sortOrder: number;
}): Promise<void> {
  const { error } = await supabase.from('barberia_media').insert({
    barberia_id: input.barberiaId,
    kind: input.kind,
    public_url: input.publicUrl,
    alt_text: input.altText,
    sort_order: input.sortOrder,
  });
  if (error) throw error;
}

export async function removeMedia(barberiaId: string, mediaId: string): Promise<void> {
  const { error } = await supabase
    .from('barberia_media')
    .delete()
    .eq('id', mediaId)
    .eq('barberia_id', barberiaId);
  if (error) throw error;
}

export async function addDomain(input: {
  barberiaId: string;
  hostname: string;
  kind: DomainRow['kind'];
}): Promise<void> {
  const { error } = await supabase.from('barberia_domains').insert({
    barberia_id: input.barberiaId,
    hostname: input.hostname.trim().toLowerCase(),
    kind: input.kind,
    status: 'pending',
  });
  if (error) throw error;
}

export async function provisionBarberia(input: {
  name: string;
  slug: string;
  hostname: string;
  templateCode: TemplateCode;
  timezone: string;
  currency: string;
}) {
  const { data, error } = await supabase.rpc('provision_barberia', {
    p_name: input.name,
    p_slug: input.slug,
    p_hostname: input.hostname,
    p_template_code: input.templateCode,
    p_timezone: input.timezone,
    p_currency: input.currency,
  });
  if (error) throw error;
  return data as { barberia_id: string; slug: string; hostname: string };
}

export interface BarberiaAccessRow {
  membership_id: string;
  profile_id: string;
  full_name: string;
  email: string;
  role: MembershipRole;
  is_active: boolean;
  created_at: string;
}

export async function listAccess(barberiaId: string): Promise<BarberiaAccessRow[]> {
  const { data, error } = await supabase.rpc('list_barberia_access', {
    p_barberia_id: barberiaId,
  });
  if (error) throw error;
  return (data ?? []) as BarberiaAccessRow[];
}

export async function grantAccess(input: {
  barberiaId: string;
  email: string;
  role: MembershipRole;
}) {
  const { data, error } = await supabase.rpc('grant_barberia_access', {
    p_barberia_id: input.barberiaId,
    p_email: input.email,
    p_role: input.role,
  });
  if (error) throw error;
  return data as { membership_id: string; profile_id: string; reactivated: boolean };
}

export async function revokeAccess(barberiaId: string, membershipId: string) {
  const { data, error } = await supabase.rpc('revoke_barberia_access', {
    p_barberia_id: barberiaId,
    p_membership_id: membershipId,
  });
  if (error) throw error;
  return data as { membership_id: string; is_active: boolean };
}
