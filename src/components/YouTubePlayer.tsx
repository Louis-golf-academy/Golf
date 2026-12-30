import { useState } from 'react';
import { WebView } from 'react-native-webview';
import { lang } from '../i18n/core.ts';
import { embedUrl } from '../lib/embed';
import { openLink } from '../lib/openLink';
import { usePrefs } from '../lib/prefs';

/** YouTube yêu cầu app tự khai danh tính qua Referer, nếu không sẽ báo lỗi 153 */
const APP_ORIGIN = 'https://com.louisgolf.foundations';

const page = (url: string) =>
  `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;height:100%;background:#000}iframe{width:100%;height:100%;border:0}</style><iframe src="${url}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`;

export function YouTubePlayer({ id, title }: { id: string; title: string }) {
  // Đổi ngôn ngữ giữa chừng không nạp lại video đang xem
  const { captions } = usePrefs();
  const [html] = useState(() => page(embedUrl(id, lang(), captions)));
  return (
    <WebView
      key={id}
      accessibilityLabel={title}
      source={{ html, baseUrl: APP_ORIGIN }}
      style={{ flex: 1, backgroundColor: '#000' }}
      allowsInlineMediaPlayback
      allowsFullscreenVideo
      mediaPlaybackRequiresUserAction={false}
      setSupportMultipleWindows={false}
      // Bấm logo YouTube hoặc link trong trình phát thì mở ra ngoài, không thay mất trình phát
      onShouldStartLoadWithRequest={(req) => {
        if (req.isTopFrame === false || req.url.startsWith(APP_ORIGIN) || req.url.startsWith('about:') || req.url.includes('/embed/')) return true;
        openLink(req.url);
        return false;
      }}
    />
  );
}
