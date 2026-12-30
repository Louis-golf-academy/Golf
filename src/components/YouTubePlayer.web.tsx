import { useState } from 'react';
import { lang } from '../i18n/core.ts';
import { embedUrl } from '../lib/embed';
import { usePrefs } from '../lib/prefs';

export function YouTubePlayer({ id, title }: { id: string; title: string }) {
  // Đổi ngôn ngữ giữa chừng không nạp lại video đang xem
  const { captions } = usePrefs();
  const [src] = useState(() => embedUrl(id, lang(), captions));
  return (
    <iframe
      key={id}
      src={src}
      title={title}
      style={{ width: '100%', height: '100%', border: 0 }}
      allow="autoplay; encrypted-media; picture-in-picture; fullscreen; web-share"
      allowFullScreen
      // YouTube từ chối phát (lỗi 153) nếu không biết trang nào nhúng video
      referrerPolicy="strict-origin-when-cross-origin"
    />
  );
}
