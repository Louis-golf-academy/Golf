import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { GuideView, GuideVideos } from '../../components/academy/GuideView';
import { ItemRow, lockedItem, SessionRow, skillPhoto } from '../../components/academy/parts';
import { SourceNote } from '../../components/academy/SourceNote';
import { Btn, Footer, Section, ui } from '../../components/social/ui';
import { useAcademy } from '../../lib/academy';
import { byNewest, itemLabel, SKILL_LESSON } from '../../lib/academyRules.ts';
import { needText, type Unit } from '../../lib/practiceRules.ts';
import { useLoad } from '../../lib/social';
import { colors } from '../../lib/theme';
import { useGame } from '../../sim/SimProvider';
import { tr } from '../../i18n/core.ts';
import { useLang } from '../../i18n/useLang';

/** Giới thiệu một bài tập có đo: cách làm, mức đạt và các lần đã tập */
export default function Exercise() {
  useLang();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { byId, sessions, start, loadItem } = useAcademy();
  const { unit } = useGame();
  const d = byId.get(id);
  // Hình và diễn giải tải riêng; chưa tải được thì bài tập vẫn dùng bình thường với ảnh chung
  const load = useCallback(() => loadItem(id), [loadItem, id]);
  const { data: full } = useLoad(load);
  const guide = full?.body.guide;
  const p = d?.protocol;
  if (!d || !p) return <Text style={[ui.text, { padding: 24 }]}>{tr('Bài tập này đã được gỡ hoặc đang chờ duyệt lại.')}</Text>;
  const history = byNewest(sessions).filter((s) => s.drill === d.id);
  const open = history.find((s) => s.status === 'in_progress');
  const parent = d.parent ? byId.get(d.parent) : undefined;
  const go = (sid: string) => router.push({ pathname: '/session/[id]', params: { id: sid } });
  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen options={{ title: itemLabel(d) }} />
      <ScrollView contentContainerStyle={ui.page}>
        {!guide && <Image source={skillPhoto(d.skill)} style={st.photo} contentFit="cover" />}
        {d.source && <SourceNote id={d.id} version={d.v} source />}
        <Text style={ui.big}>{d.title}</Text>
        <Text style={ui.muted}>{tr('{0} phút · {1} · {2}', p.minutes, p.gear, p.place)}</Text>
        {!!guide && <GuideView guide={guide} />}
        <View style={[ui.card, { backgroundColor: colors.greenSoft }]}>
          <Text style={ui.head}>{needText(p)}</Text>
          {!!p.base && <Text style={ui.text}>{tr('Bài này lấy mốc của riêng bạn. Lần sau tập lại cùng điều kiện rồi so sánh.')}</Text>}
        </View>
        <View style={ui.card}>
          <Text style={ui.head}>{tr('Cách làm')}</Text>
          {p.how.map((h, i) => (
            <View key={h} style={{ flexDirection: 'row', gap: 10 }}>
              <Text style={[ui.strong, { color: colors.greenMid }]}>{i + 1}</Text>
              <Text style={[ui.text, { flex: 1 }]}>{h}</Text>
            </View>
          ))}
        </View>
        {!!p.safety && (
          <View style={st.safe}>
            <Ionicons name="warning" size={20} color="#8A5200" />
            <Text style={[ui.text, { flex: 1 }]}>{p.safety}</Text>
          </View>
        )}
        {!!guide && <GuideVideos videos={guide.videos} lesson={SKILL_LESSON[d.skill]} />}
        {history.length > 0 && (
          <View>
            <Section title={tr('Các lần tập')} />
            {history.slice(0, 8).map((s) => (
              <SessionRow key={s.id} s={s} />
            ))}
          </View>
        )}
        {parent && (
          <View>
            <Section title={tr('Bài học của bài tập này')} />
            <ItemRow item={parent} />
          </View>
        )}
        {!d.source && <SourceNote id={d.id} version={d.v} />}
      </ScrollView>
      <Footer>
        {open ? <Btn text={tr('Tập tiếp phiên đang dở')} onPress={() => go(open.id)} /> : <Btn icon={d.locked ? 'lock-closed' : undefined} text={d.locked ? tr('Xem quyền lợi Premium') : p.mode === 'log' ? tr('Bắt đầu ghi') : tr('Bắt đầu tập')} onPress={() => (d.locked ? lockedItem(d) : go(start(d, p.mode === 'shots' || (p.mode === 'measure' && p.base) || p.unit === 'm' ? (p.unit as Unit) : unit === 'm' ? 'm' : 'yd')))} />}
      </Footer>
    </View>
  );
}

const st = StyleSheet.create({
  photo: { width: '100%', height: 160, borderRadius: 14, backgroundColor: colors.greenSoft },
  safe: { flexDirection: 'row', gap: 10, backgroundColor: colors.warn, borderRadius: 14, padding: 14 },
});
