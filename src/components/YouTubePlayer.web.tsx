import { embedUrl } from '../lib/embed';

export function YouTubePlayer({ id, title }: { id: string; title: string }) {
  return (
    <iframe
      key={id}
      src={embedUrl(id)}
      title={title}
      style={{ width: '100%', height: '100%', border: 0 }}
      allow="autoplay; encrypted-media; picture-in-picture; fullscreen; web-share"
      allowFullScreen
      // YouTube từ chối phát (lỗi 153) nếu không biết trang nào nhúng video
      referrerPolicy="strict-origin-when-cross-origin"
    />
  );
}
