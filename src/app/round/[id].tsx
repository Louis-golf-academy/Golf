import { router, useLocalSearchParams } from 'expo-router';
import { Text } from 'react-native';
import { RoundSummary } from '../../components/sim/RoundSummary';
import { colors } from '../../lib/theme';
import { useGame } from '../../sim/SimProvider';
import { tr } from '../../i18n/core.ts';
import { useLang } from '../../i18n/useLang';

export default function RoundScreen() {
  useLang();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { history } = useGame();
  const round = history[id];
  if (!round) return <Text style={{ padding: 20, fontSize: 16, color: colors.ink }}>{tr('Không tìm thấy kết quả này.')}</Text>;
  return <RoundSummary round={round} onLesson={(lesson) => router.push({ pathname: '/lesson/[id]', params: { id: String(lesson) } })} />;
}
