import makeQr from 'qrcode-generator';
import { useMemo } from 'react';
import { View } from 'react-native';
import { tr } from '../../i18n/core.ts';
import { useLang } from '../../i18n/useLang';

/** Mã QR vẽ bằng View, không cần thư viện native. Mỗi hàng gộp các ô liền nhau cho nhẹ */
export function Qr({ text, size = 200 }: { text: string; size?: number }) {
  useLang();
  const rows = useMemo(() => {
    const qr = makeQr(0, 'M');
    qr.addData(text);
    qr.make();
    const n = qr.getModuleCount();
    return Array.from({ length: n }, (_, r) => {
      const runs: { dark: boolean; n: number }[] = [];
      for (let c = 0; c < n; c++) {
        const dark = qr.isDark(r, c);
        const last = runs[runs.length - 1];
        if (last?.dark === dark) last.n++;
        else runs.push({ dark, n: 1 });
      }
      return runs;
    });
  }, [text]);
  // Ô nguyên điểm ảnh để không có khe trắng
  const cell = Math.max(3, Math.floor(size / rows.length));
  return (
    <View style={{ padding: cell * 4, backgroundColor: '#fff', alignSelf: 'center', borderRadius: 12 }} accessible accessibilityRole="image" accessibilityLabel={tr('Mã QR chứa link mời kết bạn')}>
      {rows.map((runs, i) => (
        <View key={i} style={{ flexDirection: 'row' }}>
          {runs.map((r, j) => (
            <View key={j} style={{ width: r.n * cell, height: cell, backgroundColor: r.dark ? '#000' : '#fff' }} />
          ))}
        </View>
      ))}
    </View>
  );
}
