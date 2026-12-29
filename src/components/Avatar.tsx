import { Image } from 'expo-image';
import { Text, View } from 'react-native';
import { initialOf, isPhoto, isPreset, type AvatarPreset } from '../lib/avatarRules';
import { colors } from '../lib/theme';

// Vẽ bằng scripts/avatars/render.mjs
const PRESETS: Record<AvatarPreset, number> = {
  'mu-xanh': require('../../assets/avatars/mu-xanh.webp'),
  'duoi-ngua': require('../../assets/avatars/duoi-ngua.webp'),
  'co-dien': require('../../assets/avatars/co-dien.webp'),
  'mu-vanh': require('../../assets/avatars/mu-vanh.webp'),
  'kinh-ram': require('../../assets/avatars/kinh-ram.webp'),
  'golfer-nhi': require('../../assets/avatars/golfer-nhi.webp'),
  'rau-bac': require('../../assets/avatars/rau-bac.webp'),
  'bong-golf': require('../../assets/avatars/bong-golf.webp'),
};

/** Ảnh đại diện tròn; chưa có ảnh thì hiện chữ cái đầu của tên */
export function Avatar({ src, name, size }: { src: string | null | undefined; name: string; size: number }) {
  const source = isPreset(src) ? PRESETS[src] : isPhoto(src) ? { uri: src } : null;
  const box = { width: size, height: size, borderRadius: size / 2 };
  if (source) return <Image source={source} style={[box, { backgroundColor: colors.line }]} contentFit="cover" />;
  return (
    <View style={[box, { backgroundColor: colors.greenSoft, alignItems: 'center', justifyContent: 'center' }]}>
      <Text style={{ fontSize: size * 0.42, fontWeight: '800', color: colors.green }}>{initialOf(name)}</Text>
    </View>
  );
}
