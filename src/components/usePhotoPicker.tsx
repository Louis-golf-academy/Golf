import { useCallback, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { PHOTO_QUALITY, PHOTO_SIZE } from '../lib/avatarRules';
import { colors } from '../lib/theme';

// Chọn và thu nhỏ ảnh trong WebView đã có sẵn trong app. Thư viện chọn ảnh riêng là phần native mới,
// sẽ bắt mọi người cài lại APK và làm app cũ ngừng tự cập nhật (HUONG_DAN.md mục 9).
const PAGE = `<!doctype html><html lang="vi"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>html,body{margin:0;height:100%;background:${colors.sand}}body{display:flex;align-items:center;justify-content:center;font:600 16px system-ui,sans-serif}
label{position:relative;background:${colors.green};color:#fff;padding:16px 32px;border-radius:28px}input{position:absolute;inset:0;width:100%;height:100%;opacity:0}</style>
<label>Chọn ảnh từ máy<input id="f" type="file" accept="image/*"></label>
<script>
var send = function (m) { window.ReactNativeWebView.postMessage(m); };
document.getElementById('f').onchange = function (e) {
  var file = e.target.files[0];
  if (!file) return;
  var url = URL.createObjectURL(file), img = new Image();
  img.onerror = function () { send('error'); };
  img.onload = function () {
    try {
      var side = Math.min(img.naturalWidth, img.naturalHeight), c = document.createElement('canvas'), n = ${PHOTO_SIZE};
      c.width = c.height = n;
      var x = c.getContext('2d');
      x.fillStyle = '#fff';
      x.fillRect(0, 0, n, n);
      x.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, n, n);
      send(c.toDataURL('image/jpeg', ${PHOTO_QUALITY}));
    } catch (err) { send('error'); }
    URL.revokeObjectURL(url);
  };
  img.src = url;
};
</script></html>`;

export function usePhotoPicker(onPick: (photo: string) => void, onError: () => void) {
  const [shown, setShown] = useState(false);
  const open = useCallback(() => setShown(true), []);
  const close = () => setShown(false);
  const picker = (
    <Modal visible={shown} animationType="slide" onRequestClose={close}>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.sand }}>
        <View style={st.head}>
          <Text style={st.title}>Tải ảnh lên</Text>
          <Pressable onPress={close} hitSlop={8} style={st.close} accessibilityRole="button">
            <Text style={st.closeText}>Hủy</Text>
          </Pressable>
        </View>
        <WebView
          source={{ html: PAGE }}
          originWhitelist={['*']}
          style={{ flex: 1, backgroundColor: colors.sand }}
          onMessage={(e) => {
            const message = e.nativeEvent.data;
            close();
            if (message === 'error') onError();
            else onPick(message);
          }}
        />
      </SafeAreaView>
    </Modal>
  );
  return { open, picker };
}

const st = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, minHeight: 56 },
  title: { fontSize: 18, fontWeight: '800', color: colors.green },
  close: { minHeight: 44, justifyContent: 'center' },
  closeText: { fontSize: 16, fontWeight: '700', color: colors.green },
});
