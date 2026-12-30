import { Stack, useLocalSearchParams } from 'expo-router';
import { ScrollView, Text } from 'react-native';
import { PageView } from '../../components/PageView';
import { referencePages } from '../../content';
import { colors } from '../../lib/theme';
import { tr } from '../../i18n/core.ts';
import { useLang } from '../../i18n/useLang';

export default function RefPage() {
  useLang();
  const { key } = useLocalSearchParams<{ key: string }>();
  const item = referencePages.find((r) => r.key === key);
  if (!item) return <Text style={{ padding: 20 }}>{tr('Không tìm thấy trang.')}</Text>;
  return (
    <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 40 }}>
      <Stack.Screen options={{ title: (item.page.raw ?? item.page.kicker).replace(/^PHỤ LỤC (\w) \/ /, tr('Phụ lục $1 · ')) }} />
      <Text style={{ fontSize: 12, fontWeight: '800', letterSpacing: 1, color: colors.greenMid, marginBottom: 6 }}>{item.page.kicker}</Text>
      <PageView page={item.page} />
    </ScrollView>
  );
}
