import { useCallback } from 'react';
import { PHOTO_QUALITY, PHOTO_SIZE } from '../lib/avatarRules';

/** Cắt vuông ở giữa rồi thu nhỏ; ảnh gốc không rời khỏi máy */
async function shrink(file: File) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = PHOTO_SIZE;
    const ctx = canvas.getContext('2d');
    if (!ctx || !side) throw new Error('Không đọc được ảnh');
    // Ảnh trong suốt thì lót nền trắng, vì JPEG không có nền trong
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, PHOTO_SIZE, PHOTO_SIZE);
    ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, PHOTO_SIZE, PHOTO_SIZE);
    return canvas.toDataURL('image/jpeg', PHOTO_QUALITY);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Trên web mở thẳng khung chọn ảnh của máy; bản điện thoại ở usePhotoPicker.tsx */
export function usePhotoPicker(onPick: (photo: string) => void, onError: () => void) {
  const open = useCallback(() => {
    document.getElementById('avatar-file')?.remove();
    const input = document.createElement('input');
    input.id = 'avatar-file';
    input.type = 'file';
    input.accept = 'image/*';
    input.style.display = 'none';
    input.onchange = () => {
      const file = input.files?.[0];
      input.remove();
      if (file) shrink(file).then(onPick, onError);
    };
    // Safari trên iPhone cần ô chọn file nằm trong trang
    document.body.append(input);
    input.click();
  }, [onPick, onError]);
  return { open, picker: null };
}
