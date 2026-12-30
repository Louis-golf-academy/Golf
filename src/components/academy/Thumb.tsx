import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { thumbOf } from '../../content/thumbs';
import type { Item } from '../../lib/academyRules.ts';
import { thumbSvg, type ThumbSim } from '../../lib/simScene.ts';
import { colors } from '../../lib/theme';
import type { IconName } from '../social/ui';

const FALLBACK: Partial<Record<Item['type'], IconName>> = { tip: 'bulb', case: 'help-circle', diagnostic: 'search', mechanism: 'cog', workshop: 'construct', drill: 'barbell' };

/** Ảnh nhỏ của một mục trong danh sách: cảnh rút gọn, dáng golfer hoặc biểu tượng, để nhìn là biết nói về gì */
export function Thumb({ item }: { item: Pick<Item, 'type' | 'thumb'> }) {
  const t: ThumbSim | null | undefined = item.thumb;
  const uri = useMemo(() => {
    const svg = t && t.k !== 'icon' && t.k !== 'pic' ? thumbSvg(t) : null;
    return svg && `data:image/svg+xml;base64,${btoa(svg)}`;
  }, [t]);
  const pic = t?.k === 'pic' ? thumbOf(t.n) : undefined;
  if (uri || pic) return <Image source={uri ? { uri } : pic} style={st.box} contentFit="cover" />;
  const icon = t?.k === 'icon' ? (t.n as IconName) : (FALLBACK[item.type] ?? 'golf');
  return (
    <View style={[st.box, st.icon]}>
      <Ionicons name={icon} size={38} color="#FFD75A" />
    </View>
  );
}

const st = StyleSheet.create({
  box: { width: 84, height: 84, borderRadius: 10, backgroundColor: '#EAF2E6' },
  icon: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.green },
});
