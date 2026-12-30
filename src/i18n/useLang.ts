import { useSyncExternalStore } from 'react';
import { lang, subscribe } from './core.ts';

/** Màn hình gọi hàm này để vẽ lại khi đổi ngôn ngữ, không mất trạng thái đang có */
export const useLang = () => useSyncExternalStore(subscribe, lang, lang);
