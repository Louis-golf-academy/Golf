import { useState } from 'react';
import { Text, View } from 'react-native';
import { useAcademy } from '../../lib/academy';
import { byNewest, SKILL_NAMES } from '../../lib/academyRules.ts';
import { usePremium } from '../../lib/premium';
import { TRACKS } from '../../lib/practiceRules.ts';
import { Chips } from '../Chips';
import { Btn, Empty, ui } from '../social/ui';
import { ItemRow, SessionRow } from './parts';
import { useTrack } from './LearnHome';
import { tr } from '../../i18n/core.ts';
import { useLang } from '../../i18n/useLang';

const PLACES = [
  { key: 'all', get label() { return tr('Mọi nơi tập'); } },
  { key: 'home', get label() { return tr('Ở nhà'); } },
  { key: 'range', get label() { return tr('Sân tập'); } },
  { key: 'green', label: 'Green, short game' },
];
const TIMES = [
  { key: '999', get label() { return tr('Mọi thời lượng'); } },
  { key: '15', get label() { return tr('Tối đa 15 phút'); } },
  { key: '30', get label() { return tr('Tối đa 30 phút'); } },
];
const placeOf = (p: string) => (/nhà/.test(p) ? 'home' : /green|short|bunker/i.test(p) ? 'green' : 'range');

/** Bài tập có đo của giáo trình 5 cấp độ */
export function PracticeLibrary() {
  useLang();
  const { items } = useAcademy();
  const { track } = useTrack();
  const { locked } = usePremium();
  // Tài khoản Free thấy bài mở được trước, của mọi cấp độ
  const drills = items.filter((i) => i.type === 'drill' && i.protocol).sort((a, b) => Number(a.locked) - Number(b.locked));
  const levels = TRACKS.filter((t) => drills.some((d) => d.levels.includes(t.key)));
  const [level, setLevel] = useState<string>(!locked && levels.some((l) => l.key === track) ? track : 'all');
  const [skill, setSkill] = useState('all');
  const [place, setPlace] = useState('all');
  const [time, setTime] = useState('999');
  const [more, setMore] = useState(false);
  const count = [skill !== 'all', place !== 'all', time !== '999'].filter(Boolean).length;
  const list = drills.filter((d) => (level === 'all' || d.levels.includes(level as never)) && (skill === 'all' || d.skill === skill) && (place === 'all' || placeOf(d.protocol!.placeRaw ?? d.protocol!.place) === place) && d.protocol!.minutes <= Number(time));
  const clear = () => {
    setLevel('all');
    setSkill('all');
    setPlace('all');
    setTime('999');
  };
  return (
    <View>
      <Chips options={[{ key: 'all', label: tr('Mọi cấp độ') }, ...levels.map((l) => ({ key: l.key as string, label: l.label }))]} value={level} onChange={setLevel} />
      <Btn small quiet icon={more ? 'chevron-up' : 'options-outline'} text={more ? tr('Thu gọn') : count ? tr('Lọc thêm, đang dùng {0}', count) : tr('Lọc theo kỹ năng, nơi tập, thời gian')} onPress={() => setMore(!more)} />
      {more && (
        <>
          <Chips options={[{ key: 'all', label: tr('Mọi kỹ năng') }, ...SKILL_NAMES.filter((s) => drills.some((d) => d.skill === s.key))]} value={skill} onChange={setSkill} />
          <Chips options={PLACES} value={place} onChange={setPlace} />
          <Chips options={TIMES} value={time} onChange={setTime} />
        </>
      )}
      <Text style={[ui.strong, { marginVertical: 8 }]}>{tr('{0} bài tập', list.length)}</Text>
      {list.map((d) => (
        <ItemRow key={d.id} item={d} />
      ))}
      {list.length === 0 && (
        <Empty icon="barbell-outline" title={tr('Không có bài phù hợp')} text={tr('Thử bớt điều kiện lọc.')}>
          <Btn text={tr('Xóa bộ lọc')} onPress={clear} />
        </Empty>
      )}
    </View>
  );
}

export function PracticeHistory() {
  useLang();
  const { sessions } = useAcademy();
  const list = byNewest(sessions);
  if (!list.length) return <Empty icon="time-outline" title={tr('Chưa có phiên tập nào')} text={tr('Chọn một bài ở Thư viện, ghi từng lượt, kết quả sẽ nằm ở đây.')} />;
  return (
    <View style={{ marginTop: 8 }}>
      {list.map((s) => (
        <SessionRow key={s.id} s={s} />
      ))}
    </View>
  );
}
