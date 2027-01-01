import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import type { MyPlan, Offer, Order, Plan } from './billingRules.ts';
import { rpc } from './socialApi';

/** Chỉ bản web có giá và nút mua. Google Play và App Store không cho app dẫn người dùng sang cách trả tiền khác */
export const canBuy = Platform.OS === 'web';

export const loadOffer = () => rpc<Offer>('billing_offer');
export const loadMyPlan = () => rpc<MyPlan>('billing_me');
export const startTrial = () => rpc<MyPlan>('billing_trial_start');
export const loadOrder = (id: string) => rpc<Order>('billing_order_get', { p_id: id });
export const cancelOrder = (id: string) => rpc<Order>('billing_order_cancel', { p_id: id });
export const createOrder = (p: Plan, terms: string, key: string) => rpc<Order>('billing_order_create', { p_market: p.market, p_months: p.months, p_amount: p.amount, p_terms: terms, p_key: key });

/** Chỗ đang đứng khi bấm khóa, để mua xong quay lại đúng đó. Trang trả thẻ tải lại cả app nên phải cất ra máy */
const BACK = 'golf-louis/billing/back';
export const keepPlace = (path: string) => AsyncStorage.setItem(BACK, path).catch(() => {});
export const lastPlace = async () => {
  const p = await AsyncStorage.getItem(BACK).catch(() => null);
  return p && /^\/(?!\/)[\w/()-]*$/.test(p) ? p : '/learn';
};
