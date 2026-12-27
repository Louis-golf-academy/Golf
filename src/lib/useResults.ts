import { useEffect, useState } from 'react';
import type { Results, TourKey } from './golfStats';
import { fetchResults } from './liveData';

const FRESH_MS = 10 * 60 * 1000;
const cache = new Map<TourKey, { at: number; data: Results }>();

/** Kết quả đầy đủ của một tour, giữ trong bộ nhớ để mở qua lại không phải tải lại */
export function useResults(tour: TourKey | null) {
  const [state, setState] = useState<{ tour: TourKey; data: Results | null; failed: boolean } | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!tour) return;
    let live = true;
    const hit = cache.get(tour);
    const request = hit && Date.now() - hit.at < FRESH_MS ? Promise.resolve(hit.data) : fetchResults(tour);
    request
      .then((data) => {
        if (data !== hit?.data) cache.set(tour, { at: Date.now(), data });
        if (live) setState({ tour, data, failed: false });
      })
      .catch(() => live && setState({ tour, data: hit?.data ?? null, failed: !hit }));
    return () => {
      live = false;
    };
  }, [tour, attempt]);

  // Đang chuyển tour thì chưa hiện dữ liệu của tour trước
  const current = state?.tour === tour ? state : null;
  return { data: current?.data ?? null, failed: current?.failed ?? false, retry: () => setAttempt((n) => n + 1) };
}
