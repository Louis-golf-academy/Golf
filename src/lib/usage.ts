import { useEffect } from 'react';
import { AppState } from 'react-native';
import { supabase } from './supabase';
import { usageClock } from './usageClock.ts';

const EVERY_MS = 60_000;

/** Báo thời gian dùng app cho trang quản trị. Máy chủ tự chia phiên, xem usage_beat trong supabase/schema.sql */
export function useUsage(userId: string | undefined) {
  useEffect(() => {
    const db = supabase;
    if (!db || !userId) return;
    const clock = usageClock();
    let sending = false;
    const send = async () => {
      if (sending) return;
      sending = true;
      const seconds = clock.pending(Date.now());
      try {
        const { error } = await db.rpc('usage_beat', { p_seconds: seconds });
        // Mất mạng thì giữ lại, lần sau gửi cộng dồn
        if (!error) clock.sent(seconds);
      } catch {
        // Như trên
      } finally {
        sending = false;
      }
    };
    let on = AppState.currentState === 'active';
    clock.active(on, Date.now());
    if (on) send();
    const timer = setInterval(() => on && send(), EVERY_MS);
    const sub = AppState.addEventListener('change', (s) => {
      if ((s === 'active') === on) return;
      on = s === 'active';
      clock.active(on, Date.now());
      send();
    });
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [userId]);
}
