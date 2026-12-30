import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { PHOTOS } from '../content/photos';
import { openLink } from '../lib/openLink';
import { colors } from '../lib/theme';
import { tr } from '../i18n/core.ts';
import { useLang } from '../i18n/useLang';

/** Giấy phép CC BY yêu cầu ghi tên tác giả, giấy phép và việc đã sửa ảnh */
export default function Credits() {
  useLang();
  return (
    <ScrollView contentContainerStyle={st.page}>
      <Text style={st.text}>{tr('Ảnh chụp trong app do các tác giả dưới đây chia sẻ trên Flickr theo giấy phép Creative Commons Ghi công 2.0. Ảnh đã được cắt và nén. Ảnh xem trước của video thuộc về kênh đăng video.')}</Text>
      <Pressable onPress={() => openLink('https://creativecommons.org/licenses/by/2.0/')} accessibilityRole="link" style={st.row}>
        <Text style={st.link}>{tr('Xem giấy phép CC BY 2.0')}</Text>
      </Pressable>
      {Object.entries(PHOTOS).map(([key, p]) => (
        <Pressable key={key} onPress={() => openLink(p.url)} accessibilityRole="link" style={st.row}>
          <Text style={st.link}>{p.title}</Text>
          <Text style={st.text}>{p.author}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

const st = StyleSheet.create({
  page: { padding: 16, paddingBottom: 32, width: '100%', maxWidth: 860, alignSelf: 'center' },
  text: { fontSize: 15, lineHeight: 22, color: colors.ink },
  row: { minHeight: 48, justifyContent: 'center', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.line },
  link: { fontSize: 15, lineHeight: 21, fontWeight: '700', color: colors.greenMid },
});
