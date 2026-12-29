import { dateText, postLines, SOURCE, type PostBody } from './socialRules.ts';

/** Vẽ thẻ thành tích thành ảnh PNG (chỉ trên web). Thẻ không có email, mã mời, link hay vị trí */
export function drawCard(post: PostBody, name: string | null, at: string): string {
  const [w, h] = [1080, 1080];
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  g.fillStyle = '#0E4D2F';
  g.fillRect(0, 0, w, h);
  // Đường đồi golf và lá cờ phía dưới
  g.fillStyle = '#1F7A4D';
  g.beginPath();
  g.moveTo(0, 860);
  g.bezierCurveTo(300, 740, 640, 940, w, 800);
  g.lineTo(w, h);
  g.lineTo(0, h);
  g.fill();
  g.strokeStyle = '#fff';
  g.lineWidth = 8;
  g.beginPath();
  g.moveTo(880, 850);
  g.lineTo(880, 640);
  g.stroke();
  g.fillStyle = '#E2BF6A';
  g.beginPath();
  g.moveTo(880, 640);
  g.lineTo(980, 675);
  g.lineTo(880, 712);
  g.fill();
  const x = postLines(post);
  const write = (text: string, y: number, size: number, color: string, weight = 700) => {
    let s = size;
    do g.font = `${weight} ${s}px system-ui, sans-serif`;
    while (g.measureText(text).width > w - 160 && --s > 20);
    g.fillStyle = color;
    g.fillText(text, 80, y);
  };
  write('ALOUIS GOLF', 140, 44, '#E2BF6A', 800);
  write(x.title, 260, 52, '#fff');
  write(x.big, 460, 180, '#fff', 800);
  write(x.sub, 550, 46, '#D7EBDD', 500);
  write(`${SOURCE[post.kind]} · ${dateText(at)}`, 640, 38, '#E2BF6A', 800);
  if (name) write(name, 1010, 48, '#fff');
  return c.toDataURL('image/png');
}

/** Gửi ảnh qua bảng chia sẻ của trình duyệt; false khi trình duyệt không hỗ trợ */
export async function sendImage(url: string): Promise<boolean> {
  try {
    const file = new File([await (await fetch(url)).blob()], 'alouis-golf.png', { type: 'image/png' });
    if (!navigator.canShare?.({ files: [file] })) return false;
    await navigator.share({ files: [file] });
    return true;
  } catch (e) {
    return (e as Error).name === 'AbortError';
  }
}
