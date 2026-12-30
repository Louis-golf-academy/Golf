import { router } from 'expo-router';
import { useCallback } from 'react';
import { Text, View } from 'react-native';
import { useAcademy } from '../../lib/academy';
import { byNewest, itemProgress } from '../../lib/academyRules.ts';
import { breakTarget, TRACKS } from '../../lib/practiceRules.ts';
import { useProgress } from '../../lib/progress';
import { useLoad, useSocial } from '../../lib/social';
import { rpc } from '../../lib/socialApi';
import { dateText, type Post, type RealRound } from '../../lib/socialRules.ts';
import { ProgressBar } from '../ProgressBar';
import { Btn, ui } from '../social/ui';
import { useTrack } from './LearnHome';
import { tr } from '../../i18n/core.ts';
import { useLang } from '../../i18n/useLang';

/** Lộ trình ở tab Tiến độ: buổi đã học, phiên đã đo, và mốc điểm tính bằng vòng chơi thật */
export function PathCard() {
  useLang();
  const { items, sessions } = useAcademy();
  const { done } = useProgress();
  const { profile } = useSocial();
  const { track } = useTrack();
  const load = useCallback(async () => (profile ? (await rpc<Post[]>('post_feed', { p_mine: true, p_before: null })).flatMap((p) => (p.kind === 'round' ? [p.data as RealRound] : [])) : []), [profile]);
  const { data: rounds } = useLoad(load);
  const info = TRACKS.find((t) => t.key === track)!;
  const lessons = items.filter((i) => (i.type === 'session' || i.type === 'expert') && i.levels[0] === track);
  const read = lessons.filter((i) => itemProgress(i, done) === 1).length;
  const finished = byNewest(sessions).filter((s) => s.status === 'completed');
  const passed = new Set(finished.filter((s) => s.result?.verdict === 'pass').map((s) => s.drill)).size;
  const goal = info.target && rounds ? breakTarget(rounds, info.target) : null;
  return (
    <View style={[ui.card, { marginBottom: 14 }]}>
      <Text style={ui.head}>{tr('Lộ trình {0}', info.label)}</Text>
      {lessons.length > 0 && (
        <>
          <Text style={ui.text}>{tr('Đã học {0}/{1} {2}', read, lessons.length, track === 'expert' ? tr('chuyên đề') : tr('buổi'))}</Text>
          <ProgressBar value={read / lessons.length} height={8} />
        </>
      )}
      <Text style={ui.text}>{tr('{0} phiên tập đã ghi, {1} bài đã đạt mức', finished.length, passed)}</Text>
      {goal && (
        <>
          <View style={ui.hr} />
          <Text style={ui.strong}>{goal.reached ? tr('Đã đạt mốc {0}', info.label) : tr('Mốc {0}: {1}/2 vòng', info.label, goal.hit)}</Text>
          <Text style={ui.muted}>{tr('Cần 2 trong 3 vòng thật 18 hố gần nhất từ {0} gậy trở xuống. Vòng mô phỏng 2D và vòng 9 hố không tính.', info.target)}</Text>
          {goal.last.map((r, i) => (
            <Text key={i} style={ui.text}>{tr('{0} · {1}: {2} gậy{3}', dateText(r.date), r.course, r.total, r.total <= info.target! ? tr(', đạt') : '')}</Text>
          ))}
          <Btn small quiet icon="create-outline" text={tr('Ghi vòng chơi thật')} onPress={() => router.push('/real-round')} />
        </>
      )}
    </View>
  );
}
