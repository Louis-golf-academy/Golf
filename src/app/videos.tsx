import { useMemo, useState } from 'react';
import { SectionList, StyleSheet, Text, TextInput, View } from 'react-native';
import { Chips } from '../components/Chips';
import { VideoCard } from '../components/VideoCard';
import { PHASES, lessons, niceTitle, videos } from '../content';
import { useProgress } from '../lib/progress';
import { plain } from '../lib/text';
import { colors } from '../lib/theme';

const GROUPS = [
  { key: 'all', label: 'Mọi mục tiêu', ids: lessons.map((l) => l.id) },
  { key: 'base', label: 'Nền tảng & setup', ids: [1, 2, 3, 4] },
  { key: 'iron', label: 'Gậy sắt', ids: [5, 6] },
  { key: 'wood', label: 'Hybrid & Wood', ids: [7, 8] },
  { key: 'driver', label: 'Driver', ids: [9] },
  { key: 'short', label: 'Short game', ids: [10] },
  { key: 'putt', label: 'Putting', ids: [11] },
  { key: 'rules', label: 'Thực chiến & luật', ids: [12] },
];

const LEVELS = [{ key: 'all', label: 'Mọi trình độ' }, ...PHASES.map((p, i) => ({ key: String(i), label: `${i + 1}. ${p.label}` }))];
const inLevel = (lesson: number, level: string) => level === 'all' || (lesson >= PHASES[Number(level)].from && lesson <= PHASES[Number(level)].to);

export default function Videos() {
  const [level, setLevel] = useState('all');
  const [group, setGroup] = useState('all');
  const [q, setQ] = useState('');
  const { watched } = useProgress();
  const seenCount = videos.filter((v) => watched[v.url]).length;

  const sections = useMemo(() => {
    const ids = GROUPS.find((g) => g.key === group)!.ids;
    const nq = plain(q);
    return lessons
      .filter((l) => ids.includes(l.id) && inLevel(l.id, level))
      .map((l) => ({
        title: `Buổi ${l.id} · ${niceTitle(l.title)}`,
        data: videos.filter((v) => v.lesson === l.id && (!nq || plain(`${v.title} ${v.note} ${v.pageTitle}`).includes(nq))),
      }))
      .filter((s) => s.data.length);
  }, [group, level, q]);

  return (
    <SectionList
      sections={sections}
      keyExtractor={(v) => v.id}
      stickySectionHeadersEnabled={false}
      contentContainerStyle={{ padding: 16, paddingBottom: 32, width: '100%', maxWidth: 860, alignSelf: 'center' }}
      ListHeaderComponent={
        <View>
          <Text style={st.lead}>
            {videos.length} video kỹ thuật theo giáo trình 12 buổi, đã xem {seenCount}. Video chủ yếu tiếng Anh; có thể bật phụ đề nếu trang hỗ trợ.
          </Text>
          <TextInput style={st.search} value={q} onChangeText={setQ} placeholder="Tìm: grip, bunker, driver…" placeholderTextColor={colors.muted} />
          <Text style={st.label}>Trình độ</Text>
          <Chips
            options={LEVELS}
            value={level}
            onChange={(next) => {
              setLevel(next);
              // Mục tiêu không thuộc trình độ mới thì bỏ chọn, tránh danh sách trống
              if (!GROUPS.find((g) => g.key === group)!.ids.some((id) => inLevel(id, next))) setGroup('all');
            }}
          />
          <Text style={st.label}>Mục tiêu luyện tập</Text>
          <Chips options={GROUPS.filter((g) => g.ids.some((id) => inLevel(id, level)))} value={group} onChange={setGroup} />
        </View>
      }
      renderSectionHeader={({ section }) => <Text style={st.section}>{section.title}</Text>}
      renderItem={({ item }) => <VideoCard title={item.title} note={item.note} url={item.url} meta={item.pageTitle} lesson={item.lesson} row />}
      ListEmptyComponent={<Text style={st.lead}>Không tìm thấy video phù hợp.</Text>}
    />
  );
}

const st = StyleSheet.create({
  lead: { color: colors.muted, fontSize: 14, lineHeight: 20 },
  search: { marginTop: 10, borderWidth: 1, borderColor: colors.line, backgroundColor: '#fff', borderRadius: 999, paddingHorizontal: 16, paddingVertical: 10, fontSize: 15, color: colors.ink },
  label: { fontSize: 13, fontWeight: '700', color: colors.ink, marginTop: 12 },
  section: { fontSize: 13, fontWeight: '800', color: colors.green, marginTop: 14, marginBottom: 8 },
});
