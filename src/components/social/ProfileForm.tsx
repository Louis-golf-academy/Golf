import { useState } from 'react';
import { ScrollView, Text } from 'react-native';
import { SITE } from '../../lib/invite';
import { openLink } from '../../lib/openLink';
import { useProgress } from '../../lib/progress';
import { useAction, useSocial } from '../../lib/social';
import { rpc } from '../../lib/socialApi';
import type { SocialMe } from '../../lib/socialRules.ts';
import { colors } from '../../lib/theme';
import { LEVELS } from '../../sim/config.ts';
import { Field } from '../Field';
import { Btn, Check, ErrorText, ui } from './ui';

/** Tạo hoặc sửa hồ sơ bạn bè. Tên để trống lúc đầu, vì tên tài khoản cũng là tên đăng nhập nên không được tự lộ ra */
export function ProfileForm({ onSaved }: { onSaved?: () => void }) {
  const { profile, setMe } = useSocial();
  const golfer = useProgress().profile;
  const [name, setName] = useState(profile?.name ?? '');
  const [showLevel, setShowLevel] = useState(!!profile?.level);
  const [byName, setByName] = useState(profile?.byName ?? false);
  const [terms, setTerms] = useState(!!profile);
  const { busy, error, run } = useAction();
  const save = async () => {
    const ok = await run(async () => setMe(await rpc<SocialMe>('golfer_save', { p_name: name, p_level: showLevel ? (golfer?.level ?? profile?.level ?? null) : null, p_by_name: byName, p_terms: terms })));
    if (ok) onSaved?.();
  };
  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={ui.page}>
      {!profile && (
        <>
          <Text style={ui.big}>Golf cùng bạn bè</Text>
          <Text style={ui.text}>Kết bạn, chia sẻ tiến bộ và thách đấu nhau trên sân 2D. Bạn bè chỉ thấy những gì bạn chủ động chia sẻ.</Text>
        </>
      )}
      <Field label="Tên bạn bè sẽ thấy" value={name} onChangeText={setName} placeholder="Ví dụ: Minh Nguyễn" autoCapitalize="words" maxLength={30} />
      <Text style={ui.muted}>Đừng dùng tên đăng nhập, email hay số điện thoại.</Text>
      {(golfer || profile?.level) && <Check on={showLevel} onPress={() => setShowLevel(!showLevel)} title={`Cho bạn bè thấy trình độ: ${LEVELS[golfer?.level ?? profile!.level!].label}`} note="Trình độ do bạn tự khai, chỉ để tham khảo" />}
      <Check on={byName} onPress={() => setByName(!byName)} title="Cho phép tìm tôi theo tên" note="Tắt thì chỉ tìm được bằng mã golfer hoặc link mời" />
      {!profile && (
        <Check
          on={terms}
          onPress={() => setTerms(!terms)}
          title={
            <>
              Tôi đồng ý{' '}
              <Text style={{ color: colors.greenMid, fontWeight: '700', textDecorationLine: 'underline' }} accessibilityRole="link" onPress={() => openLink(`${SITE}/terms.html`)}>
                Điều khoản sử dụng
              </Text>
            </>
          }
          note="Tôn trọng người khác, không đăng nội dung xấu hay làm phiền"
        />
      )}
      <ErrorText text={error} />
      <Btn text={busy ? 'Đang lưu…' : profile ? 'Lưu' : 'Bắt đầu'} disabled={busy || !terms || name.trim().length < 2} onPress={save} />
    </ScrollView>
  );
}
