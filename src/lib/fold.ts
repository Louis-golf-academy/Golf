/** Bỏ dấu để tìm "minh nguyen" ra "Minh Nguyễn" */
export const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().trim();
