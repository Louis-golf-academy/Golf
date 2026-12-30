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

/** Lộ trình ở tab Tiến độ: buổi đã học, phiên đã đo, và mốc điểm tính bằng vòng chơi thật */
export function PathCard() {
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
      <Text style={ui.head}>Lộ trình {info.label}</Text>
      {lessons.length > 0 && (
        <>
          <Text style={ui.text}>
            Đã học {read}/{lessons.length} {track === 'expert' ? 'chuyên đề' : 'buổi'}
          </Text>
          <ProgressBar value={read / lessons.length} height={8} />
        </>
      )}
      <Text style={ui.text}>
        {finished.length} phiên tập đã ghi, {passed} bài đã đạt mức
      </Text>
      {goal && (
        <>
          <View style={ui.hr} />
          <Text style={ui.strong}>{goal.reached ? `Đã đạt mốc ${info.label}` : `Mốc ${info.label}: ${goal.hit}/2 vòng`}</Text>
          <Text style={ui.muted}>Cần 2 trong 3 vòng thật 18 hố gần nhất từ {info.target} gậy trở xuống. Vòng mô phỏng 2D và vòng 9 hố không tính.</Text>
          {goal.last.map((r, i) => (
            <Text key={i} style={ui.text}>
              {dateText(r.date)} · {r.course}: {r.total} gậy{r.total <= info.target! ? ', đạt' : ''}
            </Text>
          ))}
          <Btn small quiet icon="create-outline" text="Ghi vòng chơi thật" onPress={() => router.push('/real-round')} />
        </>
      )}
    </View>
  );
}
