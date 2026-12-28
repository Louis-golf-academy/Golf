import { router, useLocalSearchParams } from 'expo-router';
import { Text } from 'react-native';
import { RoundSummary } from '../../components/sim/RoundSummary';
import { colors } from '../../lib/theme';
import { useGame } from '../../sim/SimProvider';

export default function RoundScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { history } = useGame();
  const round = history[id];
  if (!round) return <Text style={{ padding: 20, fontSize: 16, color: colors.ink }}>Không tìm thấy kết quả này.</Text>;
  return <RoundSummary round={round} onLesson={(lesson) => router.push({ pathname: '/lesson/[id]', params: { id: String(lesson) } })} />;
}
