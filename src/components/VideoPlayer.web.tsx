import { StyleSheet, View } from 'react-native';
import { embedUrl } from '../content/live/videos';
import { radius } from '../lib/theme';

/** Trình phát nhúng chính thức của YouTube. Không tự phát: người xem bấm nút play trong khung */
export function VideoPlayer({ id, title }: { id: string; title: string }) {
  return (
    <View style={st.box}>
      <iframe
        src={embedUrl(id)}
        title={title}
        allow="encrypted-media; picture-in-picture; fullscreen"
        allowFullScreen
        // YouTube từ chối phát (lỗi 153) nếu không biết trang nhúng
        referrerPolicy="strict-origin-when-cross-origin"
        style={{ width: '100%', height: '100%', border: 0 }}
      />
    </View>
  );
}

const st = StyleSheet.create({ box: { width: '100%', aspectRatio: 16 / 9, backgroundColor: '#000', borderRadius: radius, overflow: 'hidden' } });
