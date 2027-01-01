// Đo lường đa ngôn ngữ. Chỉ gửi mã và nhãn cố định, không gửi chữ người dùng gõ; máy chủ lọc lại lần nữa (track_events)
import Constants from 'expo-constants';
import { AppState } from 'react-native';
import { supabase } from './supabase';

export type TrackName = 'locale_selector_opened' | 'preferences_changed' | 'translation_fallback' | 'video_impression' | 'video_play_attempt' | 'video_source_opened' | 'translation_issue_reported' | 'feed_local_supply_shortage' | 'share_click' | 'copy_success' | 'share_open' | 'paywall_view' | 'plan_select' | 'checkout_start' | 'purchase_success' | 'purchase_failed' | 'trial_start';
type Props = Partial<Record<'locale_requested' | 'locale_resolved' | 'country' | 'entity_id' | 'version' | 'category' | 'local_global' | 'from' | 'count', string | number | null>>;
type Event = { name: TrackName; t: number; props: Props & { app_version?: string } };

const MAX = 50;
const EVERY_MS = 20_000;
let queue: Event[] = [];
let context: Props = {};
let signedIn = false;
let timer: ReturnType<typeof setTimeout> | null = null;
/** Mỗi lần mở app chỉ báo một lần cho cùng một mục */
const told = new Set<string>();

async function flush() {
  timer = null;
  if (!supabase || !signedIn || !queue.length) return;
  const sent = queue.splice(0, MAX);
  const { error } = await supabase.rpc('track_events', { p_events: sent });
  // Mất mạng thì giữ lại; máy chủ chưa có hàm này thì bỏ
  if (error && !error.code) queue = [...sent, ...queue].slice(0, MAX);
}
const later = () => {
  if (!timer) timer = setTimeout(() => flush().catch(() => {}), EVERY_MS);
};

export function track(name: TrackName, props: Props = {}, once?: string) {
  const key = once && `${name}:${once}`;
  if (key) {
    if (told.has(key)) return;
    told.add(key);
  }
  if (queue.length >= MAX * 4) return;
  queue.push({ name, t: Date.now(), props: { ...context, app_version: Constants.expoConfig?.version, ...props } });
  later();
}
export function trackContext(next: Props, user: boolean) {
  context = next;
  signedIn = user;
  if (user && queue.length) later();
}
AppState.addEventListener('change', (s) => {
  if (s !== 'active') flush().catch(() => {});
});
