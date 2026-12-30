import { useMemo, useState } from 'react';
import { SectionList, StyleSheet, Text, View } from 'react-native';
import { Chips } from '../components/Chips';
import { TournamentCard } from '../components/TournamentCard';
import { byDate, tournamentStatus, type Tournament } from '../content/live';
import { useLive } from '../lib/live';
import { usePrefs } from '../lib/prefs';
import { colors } from '../lib/theme';
import { tr } from '../i18n/core.ts';
import { useLang } from '../i18n/useLang';

type Filter = 'vn' | 'pro' | 'junior' | 'intl';
const FILTERS: { key: Filter; label: string }[] = [
  { key: 'vn', get label() { return tr('Việt Nam'); } },
  { key: 'pro', get label() { return tr('Chuyên nghiệp VN'); } },
  { key: 'junior', get label() { return tr('Giải trẻ VN'); } },
  { key: 'intl', get label() { return tr('Quốc tế'); } },
];
const match = (t: Tournament, f: Filter) => {
  if (f === 'intl') return t.region === 'intl';
  if (t.region !== 'vn') return false;
  if (f === 'junior') return t.tour === 'VGA Junior Tour';
  if (f === 'pro') return t.tour === 'VGA Tour' || t.tour === 'VGA Development Tour';
  return true;
};

export default function Tournaments() {
  const lang = useLang();
  const { tournaments } = useLive();
  const [filter, setFilter] = useState<Filter>(usePrefs().country === 'VN' ? 'vn' : 'intl');

  const sections = useMemo(() => {
    const list = tournaments.tournaments.filter((t) => match(t, filter)).sort(byDate);
    const groups = new Map<string, Tournament[]>();
    for (const t of list.filter((x) => tournamentStatus(x) !== 'past')) {
      const [y, m] = (t.start ?? t.month ?? '').split('-');
      const title = tr('Tháng {0}/{1}', Number(m), y);
      groups.set(title, [...(groups.get(title) ?? []), t]);
    }
    const past = list.filter((t) => tournamentStatus(t) === 'past').reverse();
    return [...[...groups].map(([title, data]) => ({ title, data })), ...(past.length ? [{ title: tr('Đã kết thúc'), data: past }] : [])];
  }, [tournaments, filter, lang]);

  const [y, m, d] = tournaments.updatedAt.split('-').map(Number);
  return (
    <SectionList
      sections={sections}
      keyExtractor={(t) => t.id}
      stickySectionHeadersEnabled={false}
      contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
      ListHeaderComponent={
        <View>
          <Text style={st.lead}>{tr('Lịch dự kiến, tổng hợp từ báo chí ngày {0}/{1}/{2}. Ban tổ chức có thể thay đổi, hãy xác nhận trước khi đăng ký.', d, m, y)}</Text>
          <Chips options={FILTERS} value={filter} onChange={setFilter} />
        </View>
      }
      renderSectionHeader={({ section }) => <Text style={st.section}>{section.title}</Text>}
      renderItem={({ item }) => <TournamentCard item={item} />}
      ListEmptyComponent={<Text style={st.lead}>{tr('Chưa có giải trong mục này.')}</Text>}
    />
  );
}

const st = StyleSheet.create({
  lead: { color: colors.muted, fontSize: 14, lineHeight: 20 },
  section: { fontSize: 15, fontWeight: '800', color: colors.green, marginTop: 14, marginBottom: 8 },
});
