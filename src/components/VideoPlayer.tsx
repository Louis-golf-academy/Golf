import { StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { embedUrl } from '../content/live/videos';
import { openLink } from '../lib/openLink';
import { radius } from '../lib/theme';

const SITE = 'https://louis-golf-academy.github.io/Golf/';

/** Trình phát nhúng chính thức của YouTube. Không tự phát: người xem bấm nút play trong khung */
export function VideoPlayer({ id }: { id: string; title: string }) {
  // baseUrl để YouTube biết trang nhúng, nếu không sẽ báo lỗi 153
  const html = `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="strict-origin-when-cross-origin"><style>html,body,iframe{margin:0;width:100%;height:100%;border:0;background:#000}</style><iframe src="${embedUrl(id)}" allow="encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`;
  return (
    <View style={st.box}>
      <WebView
        source={{ html, baseUrl: SITE }}
        style={{ backgroundColor: '#000' }}
        scrollEnabled={false}
        allowsInlineMediaPlayback
        allowsFullscreenVideo
        mediaPlaybackRequiresUserAction
        setSupportMultipleWindows={false}
        onShouldStartLoadWithRequest={(r) => {
          // Bấm vào logo hoặc tên kênh thì mở YouTube bên ngoài, giữ nguyên khung phát
          if (r.isTopFrame === false || r.url === SITE || r.url.startsWith('about:') || r.url.startsWith('data:')) return true;
          openLink(r.url);
          return false;
        }}
      />
    </View>
  );
}

const st = StyleSheet.create({ box: { width: '100%', aspectRatio: 16 / 9, backgroundColor: '#000', borderRadius: radius, overflow: 'hidden' } });
