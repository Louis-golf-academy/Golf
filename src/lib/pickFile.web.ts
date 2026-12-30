export const canPick = true;
/** Mở hộp chọn file của trình duyệt, trả về chữ trong file. null khi người dùng bấm hủy */
export const pickText = () =>
  new Promise<string | null>((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.onchange = () => (input.files?.[0] ? input.files[0].text().then(resolve, reject) : resolve(null));
    input.oncancel = () => resolve(null);
    input.click();
  });
