// Quy tắc tài khoản, hàm thuần (test: npm run test:auth).
import { tr } from '../i18n/core.ts';


/** Supabase cần địa chỉ email. Đuôi .invalid không tồn tại, nên không ai nhận được thư đặt lại mật khẩu thay chủ tài khoản */
export const USERNAME_DOMAIN = 'golf-louis.invalid';
export const PASSWORD_MIN = 8;

export const cleanUsername = (s: string) => s.trim().toLowerCase();
export const usernameToEmail = (name: string) => `${cleanUsername(name)}@${USERNAME_DOMAIN}`;

export function usernameError(name: string) {
  const n = cleanUsername(name);
  if (n.length < 3 || n.length > 30) return tr('Tên tài khoản cần từ 3 đến 30 ký tự.');
  if (!/^[a-z0-9]+(?:[._][a-z0-9]+)*$/.test(n)) return tr('Tên tài khoản chỉ gồm chữ không dấu, số, dấu chấm và gạch dưới, ví dụ: minh.golf');
  return null;
}

export function passwordError(password: string, repeat: string) {
  if (password.length < PASSWORD_MIN) return tr('Mật khẩu cần ít nhất {0} ký tự.', PASSWORD_MIN);
  // Máy chủ băm bằng bcrypt, chỉ nhận tối đa 72 byte
  if (new TextEncoder().encode(password).length > 72) return tr('Mật khẩu quá dài.');
  if (password !== repeat) return tr('Hai lần nhập mật khẩu chưa giống nhau.');
  return null;
}

const MESSAGES: Record<string, string> = {
  get invalid_credentials() { return tr('Sai tên tài khoản hoặc mật khẩu.'); },
  get user_already_exists() { return tr('Tên tài khoản này đã có người dùng. Hãy chọn tên khác.'); },
  get email_exists() { return tr('Tên tài khoản này đã có người dùng. Hãy chọn tên khác.'); },
  get weak_password() { return tr('Mật khẩu quá dễ đoán. Hãy chọn mật khẩu khác.'); },
  get same_password() { return tr('Mật khẩu mới phải khác mật khẩu cũ.'); },
  get over_request_rate_limit() { return tr('Bạn thử quá nhiều lần. Hãy đợi vài phút rồi thử lại.'); },
  get user_banned() { return tr('Tài khoản đang bị khóa. Hãy liên hệ học viện.'); },
  get signup_disabled() { return tr('Học viện đang tạm ngừng nhận tài khoản mới.'); },
  get reauthentication_needed() { return tr('Hãy đăng xuất, đăng nhập lại rồi đổi mật khẩu.'); },
};

export function authMessage(e: unknown) {
  const { code, name } = (e ?? {}) as { code?: string; name?: string };
  if (code && MESSAGES[code]) return MESSAGES[code];
  if (name === 'AuthRetryableFetchError') return tr('Không kết nối được máy chủ. Hãy kiểm tra mạng rồi thử lại.');
  return tr('Có lỗi xảy ra. Hãy thử lại sau.');
}
