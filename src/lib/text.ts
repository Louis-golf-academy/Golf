/** Bỏ dấu và chữ hoa để tìm kiếm */
export const plain = (s: string) => s.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();
