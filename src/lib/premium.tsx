import { router } from 'expo-router';
import { useCallback, useMemo, useSyncExternalStore } from 'react';
import { getLesson, niceTitle } from '../content';
import { lessonPhoto } from '../content/photos';
import { useAcademy } from './academy';
import { FREE_HOLES, FREE_LESSONS, FREE_QUICK, type Paywall } from './premiumRules.ts';
import { track } from './track';

let shown: Paywall | null = null;
const listeners = new Set<() => void>();
const set = (p: Paywall | null) => {
  shown = p;
  listeners.forEach((l) => l());
};
/** Mở popup ngay trên màn hình đang xem; đóng lại thì vẫn ở đúng chỗ vừa bấm */
export function openPaywall(p: Paywall) {
  track('paywall_view', { category: p.kind });
  set(p);
}
export const closePaywall = () => set(null);
export const usePaywall = () =>
  useSyncExternalStore(
    (f) => {
      listeners.add(f);
      return () => listeners.delete(f);
    },
    () => shown,
    () => null,
  );

export const lessonPaywall = (id: number): Paywall => {
  const l = getLesson(id);
  return { kind: 'lesson', title: l ? niceTitle(l.title) : '', level: 'Newbie', goal: l?.pages.slice(0, 4).map((p) => p.title).join(' · '), photo: lessonPhoto(id) };
};

/** Quyền của người đang dùng. Chưa biết quyền thì danh sách chưa hiện khóa; màn hình bài học tự chờ */
export function usePremium() {
  const { full } = useAcademy();
  const locked = full === false;
  const openLesson = useCallback(
    (id: number, page?: number) => (locked && id > FREE_LESSONS ? openPaywall(lessonPaywall(id)) : router.push({ pathname: '/lesson/[id]', params: { id: String(id), ...(page === undefined ? {} : { page: String(page) }) } })),
    [locked],
  );
  return useMemo(
    () => ({
      full,
      /** Tài khoản Free, đã chắc chắn */
      locked,
      lessonLocked: (id: number) => locked && id > FREE_LESSONS,
      quickLocked: (id: string) => locked && !FREE_QUICK.includes(id),
      holeLocked: (id: string) => locked && !FREE_HOLES.includes(id),
      openLesson,
      /** Mở trang tạo thách đấu, hoặc popup khi tài khoản là Free. Máy chủ cũng kiểm tra lại */
      newDuel: (params: Record<string, string> = {}, replace = false) => (locked ? openPaywall({ kind: 'duel' }) : router[replace ? 'replace' : 'push']({ pathname: '/challenge/new', params })),
    }),
    [full, locked, openLesson],
  );
}
