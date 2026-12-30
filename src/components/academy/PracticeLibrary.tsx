import { useState } from 'react';
import { Text, View } from 'react-native';
import { useAcademy } from '../../lib/academy';
import { byNewest, SKILL_NAMES } from '../../lib/academyRules.ts';
import { TRACKS } from '../../lib/practiceRules.ts';
import { Chips } from '../Chips';
import { Btn, Empty, ui } from '../social/ui';
import { ItemRow, SessionRow } from './parts';
import { useTrack } from './LearnHome';

const PLACES = [
  { key: 'all', label: 'Mọi nơi tập' },
  { key: 'home', label: 'Ở nhà' },
  { key: 'range', label: 'Sân tập' },
  { key: 'green', label: 'Green, short game' },
];
const TIMES = [
  { key: '999', label: 'Mọi thời lượng' },
  { key: '15', label: 'Tối đa 15 phút' },
  { key: '30', label: 'Tối đa 30 phút' },
];
const placeOf = (p: string) => (/nhà/.test(p) ? 'home' : /green|short|bunker/i.test(p) ? 'green' : 'range');

/** Bài tập có đo của giáo trình 5 cấp độ */
export function PracticeLibrary() {
  const { items } = useAcademy();
  const { track } = useTrack();
  const drills = items.filter((i) => i.type === 'drill' && i.protocol);
  const levels = TRACKS.filter((t) => drills.some((d) => d.levels.includes(t.key)));
  const [level, setLevel] = useState<string>(levels.some((l) => l.key === track) ? track : 'all');
  const [skill, setSkill] = useState('all');
  const [place, setPlace] = useState('all');
  const [time, setTime] = useState('999');
  const [more, setMore] = useState(false);
  const count = [skill !== 'all', place !== 'all', time !== '999'].filter(Boolean).length;
  const list = drills.filter((d) => (level === 'all' || d.levels.includes(level as never)) && (skill === 'all' || d.skill === skill) && (place === 'all' || placeOf(d.protocol!.place) === place) && d.protocol!.minutes <= Number(time));
  const clear = () => {
    setLevel('all');
    setSkill('all');
    setPlace('all');
    setTime('999');
  };
  return (
    <View>
      <Chips options={[{ key: 'all', label: 'Mọi cấp độ' }, ...levels.map((l) => ({ key: l.key as string, label: l.label }))]} value={level} onChange={setLevel} />
      <Btn small quiet icon={more ? 'chevron-up' : 'options-outline'} text={more ? 'Thu gọn' : count ? `Lọc thêm, đang dùng ${count}` : 'Lọc theo kỹ năng, nơi tập, thời gian'} onPress={() => setMore(!more)} />
      {more && (
        <>
          <Chips options={[{ key: 'all', label: 'Mọi kỹ năng' }, ...SKILL_NAMES.filter((s) => drills.some((d) => d.skill === s.key))]} value={skill} onChange={setSkill} />
          <Chips options={PLACES} value={place} onChange={setPlace} />
          <Chips options={TIMES} value={time} onChange={setTime} />
        </>
      )}
      <Text style={[ui.strong, { marginVertical: 8 }]}>{list.length} bài tập</Text>
      {list.map((d) => (
        <ItemRow key={d.id} item={d} />
      ))}
      {list.length === 0 && (
        <Empty icon="barbell-outline" title="Không có bài phù hợp" text="Thử bớt điều kiện lọc.">
          <Btn text="Xóa bộ lọc" onPress={clear} />
        </Empty>
      )}
    </View>
  );
}

export function PracticeHistory() {
  const { sessions } = useAcademy();
  const list = byNewest(sessions);
  if (!list.length) return <Empty icon="time-outline" title="Chưa có phiên tập nào" text="Chọn một bài ở Thư viện, ghi từng lượt, kết quả sẽ nằm ở đây." />;
  return (
    <View style={{ marginTop: 8 }}>
      {list.map((s) => (
        <SessionRow key={s.id} s={s} />
      ))}
    </View>
  );
}
