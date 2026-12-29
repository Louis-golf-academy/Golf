import { useSegments } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { featureOf } from './features.ts';
import { supabase } from './supabase';
import { usageClock } from './usageClock.ts';

const EVERY_MS = 60_000;

/** Báo thời gian dùng app cho trang quản trị. Máy chủ tự chia phiên, xem usage_beat trong supabase/schema.sql */
export function UsageMeter({ userId }: { userId: string | undefined }) {
  const [clock] = useState(usageClock);
  const feature = featureOf(useSegments());
  useEffect(() => {
    clock.feature(feature, Date.now());
  }, [clock, feature]);

  useEffect(() => {
    const db = supabase;
    if (!db || !userId) return;
    let sending = false;
    const send = async () => {
      if (sending) return;
      sending = true;
      const beat = clock.pending(Date.now());
      try {
        const { error } = await db.rpc('usage_beat', { p_seconds: beat.seconds, p_features: beat.features });
        // Mất mạng thì giữ lại, lần sau gửi cộng dồn
        if (!error) clock.sent(beat);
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
  }, [clock, userId]);
  return null;
}
