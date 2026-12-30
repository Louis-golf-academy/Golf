import { useMemo, useState } from 'react';
import { SectionList, StyleSheet, Text, TextInput, View } from 'react-native';
import { Chips } from '../components/Chips';
import { VideoCard } from '../components/VideoCard';
import { PHASES, lessons, niceTitle, videos } from '../content';
import { useProgress } from '../lib/progress';
import { plain } from '../lib/text';
import { colors } from '../lib/theme';
import { tr } from '../i18n/core.ts';
import { useLang } from '../i18n/useLang';

const GROUPS = [
  { key: 'all', get label() { return tr('Mọi mục tiêu'); }, ids: Array.from({ length: 12 }, (_, i) => i + 1) },
  { key: 'base', get label() { return tr('Nền tảng & setup'); }, ids: [1, 2, 3, 4] },
  { key: 'iron', get label() { return tr('Gậy sắt'); }, ids: [5, 6] },
  { key: 'wood', label: 'Hybrid & Wood', ids: [7, 8] },
  { key: 'driver', label: 'Driver', ids: [9] },
  { key: 'short', label: 'Short game', ids: [10] },
  { key: 'putt', label: 'Putting', ids: [11] },
  { key: 'rules', get label() { return tr('Thực chiến & luật'); }, ids: [12] },
];

const levels = () => [{ key: 'all', get label() { return tr('Mọi trình độ'); } }, ...PHASES.map((p, i) => ({ key: String(i), label: `${i + 1}. ${p.label}` }))];
const inLevel = (lesson: number, level: string) => level === 'all' || (lesson >= PHASES[Number(level)].from && lesson <= PHASES[Number(level)].to);

export default function Videos() {
  const lang = useLang();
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
        title: tr('Buổi {0} · {1}', l.id, niceTitle(l.title)),
        data: videos.filter((v) => v.lesson === l.id && (!nq || plain(`${v.title} ${v.note} ${v.pageTitle}`).includes(nq))),
      }))
      .filter((s) => s.data.length);
  }, [group, level, q, lang]);

  return (
    <SectionList
      sections={sections}
      keyExtractor={(v) => v.id}
      stickySectionHeadersEnabled={false}
      contentContainerStyle={{ padding: 16, paddingBottom: 32, width: '100%', maxWidth: 860, alignSelf: 'center' }}
      ListHeaderComponent={
        <View>
          <Text style={st.lead}>{tr('{0} video kỹ thuật theo giáo trình 12 buổi, đã xem {1}. Video chủ yếu tiếng Anh; có thể bật phụ đề nếu trang hỗ trợ.', videos.length, seenCount)}</Text>
          <TextInput style={st.search} value={q} onChangeText={setQ} placeholder={tr('Tìm: grip, bunker, driver…')} placeholderTextColor={colors.muted} />
          <Text style={st.label}>{tr('Trình độ')}</Text>
          <Chips
            options={levels()}
            value={level}
            onChange={(next) => {
              setLevel(next);
              // Mục tiêu không thuộc trình độ mới thì bỏ chọn, tránh danh sách trống
              if (!GROUPS.find((g) => g.key === group)!.ids.some((id) => inLevel(id, next))) setGroup('all');
            }}
          />
          <Text style={st.label}>{tr('Mục tiêu luyện tập')}</Text>
          <Chips options={GROUPS.filter((g) => g.ids.some((id) => inLevel(id, level)))} value={group} onChange={setGroup} />
        </View>
      }
      renderSectionHeader={({ section }) => <Text style={st.section}>{section.title}</Text>}
      renderItem={({ item }) => <VideoCard title={item.title} note={item.note} url={item.url} meta={item.pageTitle} lesson={item.lesson} row />}
      ListEmptyComponent={<Text style={st.lead}>{tr('Không tìm thấy video phù hợp.')}</Text>}
    />
  );
}

const st = StyleSheet.create({
  lead: { color: colors.muted, fontSize: 14, lineHeight: 20 },
  search: { marginTop: 10, borderWidth: 1, borderColor: colors.line, backgroundColor: '#fff', borderRadius: 999, paddingHorizontal: 16, paddingVertical: 10, fontSize: 15, color: colors.ink },
  label: { fontSize: 13, fontWeight: '700', color: colors.ink, marginTop: 12 },
  section: { fontSize: 13, fontWeight: '800', color: colors.green, marginTop: 14, marginBottom: 8 },
});
