import Ionicons from '@expo/vector-icons/Ionicons';
import { Linking, StyleSheet, Text, View } from 'react-native';
import type { Block, Page } from '../content';
import { figureOf } from '../content/figures';
import { images } from '../content/images';
import { colors, radius } from '../lib/theme';
import { VideoCard } from './VideoCard';
import { ZoomImage } from './ZoomImage';
import { tr } from '../i18n/core.ts';
import { useLang } from '../i18n/useLang';

export function PageView({ page, showTitle = true, lesson }: { page: Page; showTitle?: boolean; lesson?: number }) {
  useLang();
  return (
    <View>
      {showTitle && !!page.title && <Text style={s.title}>{page.title}</Text>}
      {page.blocks.map((b, i) => (
        <View key={i}>
          {b.t === 'video' && page.blocks[i - 1]?.t !== 'video' && <Text style={s.videoHead}>{tr('VIDEO THỊ PHẠM · XEM VÀ TẬP')}</Text>}
          <BlockView b={b} first={i === 0} lesson={lesson} />
        </View>
      ))}
    </View>
  );
}

/** Biểu tượng theo loại hộp, để lướt qua là biết hộp nói về gì */
const ICONS: [RegExp, 'warning' | 'barbell' | 'checkbox' | 'key' | 'hand-left' | 'help-circle' | 'speedometer' | 'eye' | 'bulb'][] = [
  [/AN TOÀN|CẢNH BÁO/, 'warning'],
  [/TỰ KIỂM|KIỂM TRA|ĐẠT/, 'checkbox'],
  [/CÂU HỎI|TÌNH HUỐNG/, 'help-circle'],
  [/BÀI TẬP|TẬP/, 'barbell'],
  [/GIỚI HẠN/, 'hand-left'],
  [/ĐIỂM CẦN NẮM|GHI NHỚ/, 'key'],
  [/KPI/, 'speedometer'],
  [/QUAN SÁT|NHÌN/, 'eye'],
];
const calloutIcon = (label: string) => ICONS.find(([re]) => re.test(label.toLocaleUpperCase('vi')))?.[1] ?? 'bulb';

function LinkedText({ text, links, style }: { text: string; links?: { text: string; url: string }[]; style: any }) {
  if (!links?.length) return <Text style={style}>{text}</Text>;
  // Gắn liên kết vào đúng đoạn chữ có link
  const parts: (string | { text: string; url: string })[] = [];
  let rest = text;
  for (const l of links) {
    const idx = rest.indexOf(l.text);
    if (idx < 0 || !l.text) continue;
    parts.push(rest.slice(0, idx), l);
    rest = rest.slice(idx + l.text.length);
  }
  parts.push(rest);
  return (
    <Text style={style}>
      {parts.map((p, i) =>
        typeof p === 'string' ? (
          p
        ) : (
          <Text key={i} style={s.link} onPress={() => Linking.openURL(p.url)} accessibilityRole="link">
            {p.text}
          </Text>
        ),
      )}
    </Text>
  );
}

function BlockView({ b, first, lesson }: { b: Block; first: boolean; lesson?: number }) {
  switch (b.t) {
    case 'h2':
      return <Text style={[s.h2, first && { marginTop: 4 }]}>{b.text}</Text>;
    case 'sub':
      return <LinkedText style={s.sub} text={b.text} links={b.links} />;
    case 'p':
      return <LinkedText style={s.p} text={b.text} links={b.links} />;
    case 'small':
      return <LinkedText style={s.small} text={b.text} links={b.links} />;
    case 'bullet':
      return (
        <View style={s.bulletRow}>
          <View style={s.dot} />
          <LinkedText style={[s.p, { flex: 1, marginBottom: 0 }]} text={b.text} links={b.links} />
        </View>
      );
    case 'img': {
      // Giáo trình 5 cấp độ gửi hình kèm trong bài
      const src = b.src.startsWith('data:') ? { uri: b.src } : (figureOf(b.src)?.src ?? images[b.src]);
      if (!src) return null;
      return (
        <View style={s.figure}>
          <ZoomImage source={src} ar={figureOf(b.src)?.ar ?? b.ar} caption={b.caption} />
          {!!b.caption && <Text style={s.caption}>{b.caption}</Text>}
        </View>
      );
    }
    case 'callout':
      return (
        <View style={[s.callout, /AN TOÀN/.test(b.raw ?? b.label) && { backgroundColor: colors.warn, borderLeftColor: colors.gold }]}>
          {!!b.label && (
            <View style={s.calloutHead}>
              <Ionicons name={calloutIcon(b.raw ?? b.label)} size={18} color={colors.greenMid} />
              <Text style={[s.calloutLabel, { flex: 1 }]}>{b.label}</Text>
            </View>
          )}
          <Text style={s.calloutText}>{b.text}</Text>
        </View>
      );
    case 'table':
      return <Table rows={b.rows} />;
    case 'video':
      return <VideoCard title={b.title} note={b.note} url={b.url} lesson={lesson} />;
  }
}

function Table({ rows }: { rows: string[][] }) {
  const [head, ...body] = rows;
  const twoCol = head.length === 2;
  // Bảng 2 cột (thời gian / hoạt động, thuật ngữ / nghĩa) hiển thị dạng danh sách cho dễ đọc trên điện thoại
  if (twoCol) {
    return (
      <View style={s.table}>
        <View style={[s.tr, s.thRow]}>
          <Text style={[s.th, { width: 96 }]}>{head[0]}</Text>
          <Text style={[s.th, { flex: 1 }]}>{head[1]}</Text>
        </View>
        {body.map((r, i) => (
          <View key={i} style={[s.tr, i % 2 === 1 && s.zebra]}>
            <Text style={[s.tdStrong, { width: 96 }]}>{r[0]}</Text>
            <Text style={[s.td, { flex: 1 }]}>{r[1]}</Text>
          </View>
        ))}
      </View>
    );
  }
  return (
    <View style={s.table}>
      {rows.map((r, i) => (
        <View key={i} style={[s.tr, i === 0 && s.thRow, i > 0 && i % 2 === 0 && s.zebra]}>
          {r.map((c, j) => (
            <Text key={j} style={[i === 0 ? s.th : j === 0 ? s.tdStrong : s.td, { flex: 1 }]}>
              {c}
            </Text>
          ))}
        </View>
      ))}
    </View>
  );
}

export const s = StyleSheet.create({
  title: { fontSize: 24, lineHeight: 30, fontWeight: '800', color: colors.green, marginBottom: 12 },
  h2: { fontSize: 18, fontWeight: '700', color: colors.ink, marginTop: 18, marginBottom: 6 },
  sub: { fontSize: 15, lineHeight: 22, color: colors.muted, marginBottom: 10, fontStyle: 'italic' },
  p: { fontSize: 16, lineHeight: 25, color: colors.ink, marginBottom: 10 },
  small: { fontSize: 14, lineHeight: 21, color: colors.muted, marginBottom: 8 },
  videoHead: { fontSize: 12, fontWeight: '800', letterSpacing: 1, color: '#C0392B', marginTop: 18, marginBottom: 8 },
  link: { color: colors.greenMid, textDecorationLine: 'underline' },
  bulletRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', marginBottom: 8 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.gold, marginTop: 9 },
  figure: { backgroundColor: colors.card, borderRadius: radius, padding: 10, marginVertical: 10, borderWidth: 1, borderColor: colors.line },
  caption: { fontSize: 13, lineHeight: 18, color: colors.muted, marginTop: 8 },
  callout: { backgroundColor: colors.greenSoft, borderLeftWidth: 4, borderLeftColor: colors.greenMid, padding: 14, borderRadius: 10, marginVertical: 10 },
  calloutHead: { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 4 },
  calloutLabel: { fontSize: 12, fontWeight: '800', letterSpacing: 1, color: colors.green },
  calloutText: { fontSize: 15, lineHeight: 22, color: colors.ink },
  table: { borderWidth: 1, borderColor: colors.line, borderRadius: 10, overflow: 'hidden', marginVertical: 10, backgroundColor: colors.card },
  tr: { flexDirection: 'row', gap: 8, paddingHorizontal: 10, paddingVertical: 8 },
  thRow: { backgroundColor: colors.green },
  zebra: { backgroundColor: '#F4F7F4' },
  th: { color: '#fff', fontWeight: '700', fontSize: 13 },
  td: { color: colors.ink, fontSize: 14, lineHeight: 20 },
  tdStrong: { color: colors.green, fontSize: 14, lineHeight: 20, fontWeight: '700' },
});
