import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { challengeSub, challengeTitle, headline, isOpen, leftText, minePlayer, type Challenge } from '../../lib/socialRules.ts';
import { colors } from '../../lib/theme';
import { ui } from './ui';
import { tr } from '../../i18n/core.ts';
import { useLang } from '../../i18n/useLang';

export const openChallenge = (id: string) => router.push({ pathname: '/challenge/[id]', params: { id } });

function nextStep(c: Challenge) {
  const me = minePlayer(c);
  const host = c.players.find((p) => p.host);
  if (me.status === 'invited') return tr('{0} mời bạn, chạm để xem', host?.name ?? tr('Bạn của bạn'));
  if (me.status === 'accepted') return c.joined >= 2 ? tr('Đến lượt bạn chơi') : tr('Chờ bạn kia nhận lời');
  if (me.status === 'playing') return tr('Đang chơi dở, chạm để tiếp tục');
  return tr('Bạn đã xong, chờ người khác');
}

export function ChallengeCard({ c, dark = false }: { c: Challenge; dark?: boolean }) {
  useLang();
  const open = isOpen(c);
  const names = c.players.filter((p) => !p.me).map((p) => p.name).join(', ');
  return (
    <Pressable onPress={() => openChallenge(c.id)} accessibilityRole="button" style={({ pressed }) => [dark ? ui.green : ui.card, ui.row, pressed && { opacity: 0.85 }]}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={dark ? ui.white : ui.strong}>{challengeTitle(c)}</Text>
        <Text style={dark ? ui.onGreen : ui.muted}>{tr('Với {0}', names)}</Text>
        <Text style={dark ? ui.onGreen : ui.muted}>
          {challengeSub(c)}
          {open ? ` · ${leftText(c.deadline)}` : ''}
        </Text>
        <Text style={{ fontSize: 15, lineHeight: 21, fontWeight: '700', color: dark ? '#E2BF6A' : colors.greenMid }}>{open ? nextStep(c) : headline(c).title}</Text>
      </View>
      <Ionicons name="chevron-forward" size={22} color={dark ? '#fff' : colors.muted} />
    </Pressable>
  );
}
