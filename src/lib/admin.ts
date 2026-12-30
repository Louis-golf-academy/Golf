import { useEffect, useState } from 'react';
import type { AccountRow } from './accountList';
import type { SessionRow } from './usageExport';
import { supabase } from './supabase';
import { tr } from '../i18n/core.ts';

// Quyền do database kiểm tra (supabase/schema.sql). Ẩn nút ở đây chỉ để gọn màn hình.

/** Chưa biết hoặc mất mạng thì coi như không phải quản trị viên */
export function useIsAdmin(userId: string | undefined) {
  const [adminId, setAdminId] = useState<string | null>(null);
  useEffect(() => {
    if (!supabase || !userId) return;
    let live = true;
    supabase.rpc('is_admin').then(({ data }) => {
      if (live) setAdminId(data === true ? userId : null);
    });
    return () => {
      live = false;
    };
  }, [userId]);
  return !!userId && adminId === userId;
}

export async function fetchAccounts(): Promise<AccountRow[]> {
  if (!supabase) throw new Error(tr('Chưa cấu hình Supabase'));
  const { data, error } = await supabase.rpc('admin_list_accounts');
  if (error) throw error;
  return data as AccountRow[];
}

export async function fetchSessions(): Promise<SessionRow[]> {
  if (!supabase) throw new Error(tr('Chưa cấu hình Supabase'));
  const { data, error } = await supabase.rpc('admin_usage_sessions');
  if (error) throw error;
  return data as SessionRow[];
}
