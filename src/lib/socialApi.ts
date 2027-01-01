import { supabase } from './supabase';

/** Cổng duy nhất ra máy chủ của phần bạn bè. Lỗi nào cũng ném ra SocialError có mã */
export class SocialError extends Error {
  code: string;
  constructor(code: string) {
    super(code);
    this.code = code;
  }
}
export const socialEnabled = !!supabase;

export async function rpc<T>(name: string, args: Record<string, unknown> = {}): Promise<T> {
  if (!supabase) throw new SocialError('OFF');
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw new SocialError(error.code === 'P0001' ? error.message : error.code === 'PGRST202' ? 'OFF' : 'NETWORK');
  return data as T;
}

async function invoke<T>(name: string, body: Record<string, unknown>): Promise<T> {
  if (!supabase) throw new SocialError('OFF');
  const { data, error } = await supabase.functions.invoke(name, { body });
  if (error) throw new SocialError('NETWORK');
  if (data?.error) throw new SocialError(data.error);
  return data as T;
}

/** Gọi máy chủ tính điểm thi đấu 2D */
export const playCall = <T>(body: Record<string, unknown>) => invoke<T>('play', body);
/** Xin đường dẫn trang trả thẻ cho một đơn đã tạo */
export const cardPage = (order: string) => invoke<{ url: string }>('billing', { order });
