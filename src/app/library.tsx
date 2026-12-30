import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { FlatList, Text, View } from 'react-native';
import { ItemRow, LessonRow, SearchBox } from '../components/academy/parts';
import { Chips } from '../components/Chips';
import { Btn, Empty, ui } from '../components/social/ui';
import { lessons } from '../content';
import { useAcademy } from '../lib/academy';
import { filterItems, SKILL_LESSON, SKILL_NAMES, type Item, type ItemType } from '../lib/academyRules.ts';
import { TRACKS } from '../lib/practiceRules.ts';
import { useProgress } from '../lib/progress';
import { rpc } from '../lib/socialApi';
import { plain } from '../lib/text';

const TYPES: { key: string; label: string; types: ItemType[] | null }[] = [
  { key: 'all', label: 'Tất cả', types: null },
  { key: 'lesson', label: 'Bài học', types: ['session', 'expert', 'workshop'] },
  { key: 'diagnostic', label: 'Sửa lỗi', types: ['diagnostic'] },
  { key: 'tip', label: 'Tips', types: ['tip'] },
  { key: 'case', label: 'Tình huống', types: ['case'] },
  { key: 'mechanism', label: 'Chuyên luận', types: ['mechanism'] },
  { key: 'drill', label: 'Bài tập', types: ['drill'] },
];
const LEVELS = [{ key: 'all', label: 'Mọi cấp độ' }, ...TRACKS.map((t) => ({ key: t.key as string, label: t.label }))];
const SKILLS = [{ key: 'all', label: 'Mọi kỹ năng' }, ...SKILL_NAMES];
type Row = { key: string; item?: Item; lesson?: number };

export default function Library() {
  const params = useLocalSearchParams<{ type?: string }>();
  const { items } = useAcademy();
  const { marks } = useProgress();
  const [type, setType] = useState(params.type ?? 'all');
  const [level, setLevel] = useState('all');
  const [skill, setSkill] = useState('all');
  const [saved, setSaved] = useState(false);
  const [q, setQ] = useState('');
  const [found, setFound] = useState<{ q: string; text: Record<string, string | null> }>({ q: '', text: {} });

  // Tên bài lọc ngay trên máy; chữ trong bài thì hỏi máy chủ sau khi ngừng gõ
  useEffect(() => {
    if (plain(q).length < 2) return;
    let live = true;
    const t = setTimeout(() => {
      rpc<{ id: string; text: string | null }[]>('academy_search', { p_query: q })
        .then((r) => live && setFound({ q, text: Object.fromEntries(r.map((x) => [x.id, x.text])) }))
        .catch(() => {});
    }, 350);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [q]);

  const text = found.q === q ? found.text : undefined;
  const filtered = level !== 'all' || skill !== 'all' || saved || !!q;
  const rows = useMemo<Row[]>(() => {
    const words = plain(q).split(/\s+/).filter(Boolean);
    const newbie =
      (type === 'all' || type === 'lesson') && (level === 'all' || level === 'newbie') && !saved
        ? lessons.filter((l) => (skill === 'all' || SKILL_LESSON[skill] === l.id) && words.every((w) => plain(`buoi ${l.id} ${l.title} ${l.pages.map((p) => p.title).join(' ')}`).includes(w))).map((l) => ({ key: `n${l.id}`, lesson: l.id }))
        : [];
    const list = filterItems(items, { types: TYPES.find((t) => t.key === type)?.types ?? null, level, skill, q, saved }, marks, new Set(Object.keys(text ?? {})));
    return [...newbie, ...list.map((item) => ({ key: item.id, item }))];
  }, [items, type, level, skill, q, saved, marks, text]);
  const clear = () => {
    setLevel('all');
    setSkill('all');
    setSaved(false);
    setQ('');
  };

  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen options={{ title: 'Kho bài học' }} />
      <FlatList
        data={rows}
        keyExtractor={(r) => r.key}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 16, width: '100%', maxWidth: 720, alignSelf: 'center' }}
        initialNumToRender={12}
        ListHeaderComponent={
          <View>
            <SearchBox value={q} onChange={setQ} placeholder="Tìm, gõ không dấu cũng được" />
            <Chips options={TYPES} value={type} onChange={setType} />
            <Chips options={LEVELS} value={level} onChange={setLevel} />
            <Chips options={SKILLS} value={skill} onChange={setSkill} />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, paddingVertical: 8 }}>
              <Text style={[ui.strong, { flexGrow: 1 }]} accessibilityLiveRegion="polite">
                {rows.length} mục
              </Text>
              <Btn small quiet={!saved} icon={saved ? 'bookmark' : 'bookmark-outline'} text="Đã lưu" onPress={() => setSaved(!saved)} />
              {filtered && <Btn small quiet text="Xóa bộ lọc" onPress={clear} />}
            </View>
          </View>
        }
        ListEmptyComponent={
          <Empty icon="search" title="Không có mục phù hợp" text={saved ? 'Bấm Lưu ở một tip hoặc bài học để tìm lại ở đây.' : 'Thử bớt chữ hoặc bỏ bộ lọc.'}>
            {filtered && <Btn text="Xóa bộ lọc" onPress={clear} />}
          </Empty>
        }
        renderItem={({ item: r }) => (r.item ? <ItemRow item={r.item} snippet={q ? text?.[r.item.id] : null} /> : <LessonRow id={r.lesson!} />)}
      />
    </View>
  );
}
