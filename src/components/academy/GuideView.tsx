import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, Text, View } from 'react-native';
import type { Guide, PageGuide } from '../../lib/academy';
import { quietScene } from '../../lib/simScene.ts';
import { colors, radius } from '../../lib/theme';
import { Section, ui } from '../social/ui';
import { VideoCard } from '../VideoCard';
import { SimFigure } from './SimFigure';
import { tr } from '../../i18n/core.ts';
import { useLang } from '../../i18n/useLang';

/** Hình mô phỏng, câu chỉ chỗ cần nhìn và lời diễn giải dễ hiểu của một mục */
export function GuideView({ guide }: { guide: PageGuide }) {
  useLang();
  return (
    <View style={{ gap: 10 }}>
      {!!guide.sim && <SimFigure sim={guide.sim} label={guide.see ?? tr('Hình mô phỏng')} />}
      {!!guide.see && (
        <View style={st.row}>
          <Ionicons name="eye-outline" size={20} color={colors.greenMid} style={{ marginTop: 2 }} />
          <Text style={[ui.text, { flex: 1 }]}>{guide.see}</Text>
        </View>
      )}
      <View style={st.plain}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
          <Ionicons name="bulb" size={18} color="#FFD75A" />
          <Text style={ui.gold}>{tr('NÓI DỄ HIỂU')}</Text>
        </View>
        <Text style={st.text}>{guide.plain}</Text>
      </View>
    </View>
  );
}

/** Cảnh của một tình huống khi chưa chọn: chỉ có sân, chướng ngại và cờ, không lộ cú nên đánh */
export function SceneBefore({ guide }: { guide: Guide }) {
  useLang();
  const sim = quietScene(guide.sim);
  return sim ? <SimFigure sim={sim} label={tr('Sơ đồ tình huống')} /> : null;
}

export function GuideVideos({ videos, lesson }: { videos: Guide['videos']; lesson: number }) {
  useLang();
  if (!videos.length) return null;
  return (
    <View style={{ gap: 10 }}>
      <Section title="Xem video" />
      {videos.map((v) => (
        <VideoCard key={v.url} {...v} lesson={lesson} />
      ))}
      <Text style={ui.muted}>{tr('Video phần lớn nói tiếng Anh. Trên YouTube có thể bật phụ đề tự dịch sang tiếng Việt nếu video có phụ đề.')}</Text>
    </View>
  );
}

const st = StyleSheet.create({
  row: { flexDirection: 'row', gap: 10 },
  plain: { backgroundColor: colors.green, borderRadius: radius, padding: 16, gap: 6 },
  text: { fontSize: 17, lineHeight: 26, color: '#fff' },
});
