import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps, ReactNode } from 'react';
import { ActivityIndicator, Modal, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Loaded } from '../../lib/social';
import { colors, radius } from '../../lib/theme';
import { tr } from '../../i18n/core.ts';
import { useLang } from '../../i18n/useLang';

export type IconName = ComponentProps<typeof Ionicons>['name'];

export function Btn({ text, icon, onPress, quiet = false, danger = false, small = false, disabled = false }: { text: string; icon?: IconName; onPress: () => void; quiet?: boolean; danger?: boolean; small?: boolean; disabled?: boolean }) {
  const color = danger ? '#B3261E' : quiet ? colors.green : '#fff';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      style={({ pressed }) => [st.btn, small && st.small, quiet && st.quiet, danger && { borderColor: '#E3B4B0' }, disabled && { opacity: 0.45 }, pressed && { opacity: 0.8 }]}
    >
      {icon && <Ionicons name={icon} size={small ? 17 : 20} color={color} />}
      <Text style={[st.btnText, small && { fontSize: 15 }, { color }]}>{text}</Text>
    </Pressable>
  );
}

const TINTS = ['#0E4D2F', '#1F5FBF', '#8A4B08', '#6B3FA0', '#A3324A', '#0F6B73'];
/** Ảnh đại diện là chữ cái đầu của họ và tên, nên không cần duyệt ảnh */
export function Avatar({ name, size = 44 }: { name: string; size?: number }) {
  const words = name.trim().split(/\s+/);
  const letters = [words[0], words.length > 1 ? words[words.length - 1] : ''].map((w) => [...w][0] ?? '').join('').toUpperCase();
  const tint = TINTS[[...name].reduce((n, c) => n + c.codePointAt(0)!, 0) % TINTS.length];
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: tint, alignItems: 'center', justifyContent: 'center' }} accessible={false}>
      <Text style={{ color: '#fff', fontWeight: '800', fontSize: size * 0.36 }}>{letters || '?'}</Text>
    </View>
  );
}

export function PersonRow({ name, sub, onPress, children }: { name: string; sub?: string; onPress?: () => void; children?: ReactNode }) {
  return (
    <View style={st.person}>
      <Pressable onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? 'button' : undefined} style={({ pressed }) => [st.who, pressed && { opacity: 0.7 }]}>
        <Avatar name={name} />
        <View style={{ flex: 1 }}>
          <Text style={ui.strong}>{name}</Text>
          {!!sub && <Text style={ui.muted}>{sub}</Text>}
        </View>
      </Pressable>
      {children}
    </View>
  );
}

export function Section({ title, note, onPress }: { title: string; note?: string; onPress?: () => void }) {
  return (
    <View style={st.section}>
      <Text style={ui.section} accessibilityRole="header">{title}</Text>
      {!!note && (
        <Pressable onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? 'link' : undefined} style={{ minHeight: 44, justifyContent: 'center' }}>
          <Text style={onPress ? st.link : ui.muted}>{note}</Text>
        </Pressable>
      )}
    </View>
  );
}

export function Empty({ icon, title, text, children }: { icon: IconName; title: string; text: string; children?: ReactNode }) {
  return (
    <View style={[ui.card, { alignItems: 'center', paddingVertical: 24 }]}>
      <Ionicons name={icon} size={34} color={colors.greenMid} />
      <Text style={[ui.head, { textAlign: 'center' }]}>{title}</Text>
      <Text style={[ui.muted, { textAlign: 'center' }]}>{text}</Text>
      {children}
    </View>
  );
}

export const ErrorText = ({ text }: { text: string | null }) =>
  text ? (
    <Text style={st.error} accessibilityRole="alert">
      {text}
    </Text>
  ) : null;

export function Radio({ on, title, note, onPress }: { on: boolean; title: string; note?: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="radio" accessibilityState={{ checked: on }} style={[st.radio, on && { borderColor: colors.green, backgroundColor: colors.greenSoft }]}>
      <View style={{ flex: 1 }}>
        <Text style={ui.strong}>{title}</Text>
        {!!note && <Text style={ui.muted}>{note}</Text>}
      </View>
      <Ionicons name={on ? 'radio-button-on' : 'radio-button-off'} size={24} color={on ? colors.green : colors.muted} />
    </Pressable>
  );
}
export function Check({ on, title, note, onPress }: { on: boolean; title: ReactNode; note?: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="checkbox" accessibilityState={{ checked: on }} style={st.check}>
      <Ionicons name={on ? 'checkbox' : 'square-outline'} size={26} color={on ? colors.green : colors.muted} />
      <View style={{ flex: 1 }}>
        <Text style={ui.text}>{title}</Text>
        {!!note && <Text style={ui.muted}>{note}</Text>}
      </View>
    </Pressable>
  );
}

/** Trang tải dữ liệu từ máy chủ: đang tải, lỗi kèm nút thử lại, hoặc nội dung */
export function LoadPage<T>({ from, children, footer }: { from: Loaded<T>; children: (data: T) => ReactNode; footer?: ReactNode }) {
  useLang();
  const { data, error, loading, reload } = from;
  const insets = useSafeAreaInsets();
  if (data === null)
    return (
      <View style={st.center}>
        {error && !loading ? (
          <>
            <Text style={[ui.text, { textAlign: 'center' }]}>{error}</Text>
            <Btn text={tr('Thử lại')} onPress={reload} />
          </>
        ) : (
          <ActivityIndicator size="large" color={colors.green} accessibilityLabel={tr('Đang tải')} />
        )}
      </View>
    );
  return (
    <View style={{ flex: 1 }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={ui.page} refreshControl={<RefreshControl refreshing={false} onRefresh={reload} tintColor={colors.green} colors={[colors.green]} />}>
        {error && (
          <View style={[ui.card, { backgroundColor: colors.warn }]}>
            <Text style={ui.text}>{tr('{0} Đang hiện dữ liệu cũ.', error)}</Text>
            <Btn small quiet text={tr('Thử lại')} onPress={reload} />
          </View>
        )}
        {children(data)}
      </ScrollView>
      {footer && <View style={[st.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}>{footer}</View>}
    </View>
  );
}
export function Footer({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return <View style={[st.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}>{children}</View>;
}

/** Bảng chọn trượt lên từ đáy */
export function Sheet({ title, open, onClose, children }: { title: string; open: boolean; onClose: () => void; children: ReactNode }) {
  useLang();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={st.shade} onPress={onClose} accessibilityLabel={tr('Đóng')} />
      <View style={[st.sheet, { paddingBottom: 16 + insets.bottom }]}>
        <Text style={ui.head}>{title}</Text>
        {children}
        <Btn quiet text={tr('Đóng')} onPress={onClose} />
      </View>
    </Modal>
  );
}

export const ui = StyleSheet.create({
  page: { padding: 16, paddingBottom: 32, gap: 12, width: '100%', maxWidth: 640, alignSelf: 'center' },
  card: { backgroundColor: colors.card, borderRadius: radius, borderWidth: 1, borderColor: colors.line, padding: 16, gap: 10 },
  green: { backgroundColor: colors.green, borderRadius: radius, padding: 18, gap: 6 },
  big: { fontSize: 24, lineHeight: 31, fontWeight: '800', color: colors.green },
  head: { fontSize: 17, lineHeight: 23, fontWeight: '800', color: colors.green },
  section: { fontSize: 19, fontWeight: '800', color: colors.ink },
  text: { fontSize: 15, lineHeight: 22, color: colors.ink },
  strong: { fontSize: 16, lineHeight: 22, fontWeight: '700', color: colors.ink },
  muted: { fontSize: 14, lineHeight: 20, color: colors.muted },
  onGreen: { fontSize: 15, lineHeight: 21, color: '#D7EBDD' },
  gold: { fontSize: 13, fontWeight: '800', color: '#E2BF6A' },
  white: { fontSize: 22, lineHeight: 29, fontWeight: '800', color: '#fff' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  hr: { height: 1, backgroundColor: '#EEF1EE' },
});
const st = StyleSheet.create({
  btn: { minHeight: 50, borderRadius: 25, backgroundColor: colors.green, borderWidth: 1, borderColor: colors.green, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  small: { minHeight: 44, paddingHorizontal: 14 },
  quiet: { backgroundColor: '#fff', borderColor: colors.line },
  btnText: { fontSize: 16, fontWeight: '800' },
  person: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, minHeight: 56 },
  who: { flexGrow: 1, flexShrink: 1, flexBasis: 150, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56 },
  section: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44, marginTop: 4 },
  link: { fontSize: 15, fontWeight: '700', color: colors.greenMid },
  error: { fontSize: 15, lineHeight: 21, fontWeight: '600', color: '#A33' },
  radio: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 60, borderWidth: 1, borderColor: colors.line, borderRadius: radius, backgroundColor: colors.card, paddingHorizontal: 14, paddingVertical: 10 },
  check: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24 },
  footer: { paddingHorizontal: 16, paddingTop: 12, gap: 8, backgroundColor: colors.card, borderTopWidth: 1, borderTopColor: colors.line },
  shade: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, marginHorizontal: 'auto', width: '100%', maxWidth: 640, backgroundColor: colors.sand, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 16, gap: 12 },
});
