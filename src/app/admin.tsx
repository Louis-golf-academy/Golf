import Ionicons from '@expo/vector-icons/Ionicons';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { accountLabel, methodLabel, searchAccounts, featureText, usageStats, usageSummary, vnDateTime, type FeatureTime, type AccountRow } from '../lib/accountList';
import { fetchAccounts, fetchSessions } from '../lib/admin';
import { saveXlsx } from '../lib/saveFile';
import { colors, radius } from '../lib/theme';
import { usageWorkbook } from '../lib/usageExport';

export default function Admin() {
  const [rows, setRows] = useState<AccountRow[] | null>(null);
  const [error, setError] = useState<'denied' | 'failed' | null>(null);
  const [busy, setBusy] = useState(true);
  const [q, setQ] = useState('');
  const [all, setAll] = useState(false);

  const load = useCallback(
    () =>
      fetchAccounts()
        .then((data) => {
          setRows(data);
          setError(null);
        })
        .catch((e: { code?: string }) => setError(e?.code === '42501' ? 'denied' : 'failed'))
        .finally(() => setBusy(false)),
    [],
  );
  useEffect(() => {
    load();
  }, [load]);
  const reload = () => {
    setBusy(true);
    load();
  };

  const [saving, setSaving] = useState<'busy' | 'failed' | null>(null);
  const exportExcel = async () => {
    setSaving('busy');
    try {
      // Tải lại để file luôn có số liệu mới nhất
      const [accounts, sessions] = await Promise.all([fetchAccounts(), fetchSessions()]);
      setRows(accounts);
      const file = usageWorkbook(accounts, sessions);
      await saveXlsx(file.name, file.data);
      setSaving(null);
    } catch {
      setSaving('failed');
    }
  };

  const shown = useMemo(() => searchAccounts(rows ?? [], q), [rows, q]);

  const sum = useMemo(() => usageSummary(rows ?? []), [rows]);

  if (error === 'denied')
    return (
      <View style={st.center}>
        <Text style={st.lead}>Chỉ tài khoản quản trị xem được trang này.</Text>
      </View>
    );
  if (!rows)
    return (
      <View style={st.center}>
        {busy ? (
          <ActivityIndicator color={colors.green} size="large" />
        ) : (
          <>
            <Text style={st.lead}>Chưa tải được danh sách. Hãy kiểm tra mạng rồi thử lại.</Text>
            <Pressable onPress={reload} style={st.button} accessibilityRole="button">
              <Text style={st.buttonText}>Thử lại</Text>
            </Pressable>
          </>
        )}
      </View>
    );

  return (
    <FlatList
      data={shown}
      keyExtractor={(a) => a.id}
      contentContainerStyle={st.page}
      keyboardShouldPersistTaps="handled"
      refreshing={busy}
      onRefresh={reload}
      ListHeaderComponent={
        <View style={{ gap: 10 }}>
          <View style={st.head}>
            <Text style={st.count}>Tổng quan</Text>
            <Pressable onPress={reload} disabled={busy} style={[st.button, busy && { opacity: 0.6 }]} accessibilityRole="button">
              <Text style={st.buttonText}>{busy ? 'Đang tải…' : 'Tải lại'}</Text>
            </Pressable>
          </View>
          {error === 'failed' && (
            <Text style={st.error} accessibilityRole="alert">
              Chưa tải lại được. Đây là danh sách cũ.
            </Text>
          )}
          <View style={[st.card, st.summary]}>
            <View style={st.stat}>
              <Text style={st.meta}>Tổng số user</Text>
              <Text style={st.big}>{sum.users}</Text>
              <Text style={st.meta}>{sum.active} người đã có số liệu</Text>
            </View>
            <View style={st.stat}>
              <Text style={st.meta}>Giờ dùng trung bình</Text>
              <Text style={st.big}>{sum.average ?? 'Chưa có'}</Text>
              <Text style={st.meta}>mỗi người có số liệu</Text>
            </View>
            <View style={{ width: '100%' }}>
              <Text style={st.meta}>Tính năng hay dùng nhất</Text>
              <Text style={st.big}>{sum.top?.name ?? 'Chưa có'}</Text>
              {!!sum.top && <Text style={st.meta}>Tổng {featureText(sum.top.seconds)} của mọi người</Text>}
            </View>
            <Pressable onPress={() => setAll(!all)} style={st.more} accessibilityRole="button" accessibilityState={{ expanded: all }} aria-expanded={all}>
              <Text style={st.moreText}>Thời gian từng tính năng, tất cả user</Text>
              <Ionicons name={all ? 'chevron-up' : 'chevron-down'} size={18} color={colors.green} />
            </Pressable>
            {all && <Features list={sum.features} />}
          </View>
          <Pressable onPress={exportExcel} disabled={saving === 'busy'} style={[st.button, st.export, saving === 'busy' && { opacity: 0.6 }]} accessibilityRole="button">
            <Ionicons name="download-outline" size={20} color="#fff" />
            <Text style={st.buttonText}>{saving === 'busy' ? 'Đang tạo file…' : 'Xuất Excel chi tiết sử dụng'}</Text>
          </Pressable>
          {saving === 'failed' && (
            <Text style={st.error} accessibilityRole="alert">
              Chưa xuất được file. Hãy kiểm tra mạng rồi thử lại.
            </Text>
          )}
          <TextInput style={st.search} value={q} onChangeText={setQ} placeholder="Tìm tên hoặc email…" placeholderTextColor={colors.muted} autoCapitalize="none" accessibilityLabel="Tìm tài khoản" />
          <Text style={st.meta}>Bấm vào tài khoản để xem chi tiết. Mới đăng ký xếp trước, theo giờ Việt Nam. Rời app quá 30 phút rồi mở lại được tính là phiên mới.</Text>
        </View>
      }
      ListEmptyComponent={<Text style={st.lead}>Không tìm thấy tài khoản phù hợp.</Text>}
      renderItem={({ item }) => <AccountCard item={item} />}
    />
  );
}

/** Đủ mọi tính năng, kể cả chưa dùng, để thấy phần nào bị bỏ quên */
function Features({ list }: { list: FeatureTime[] }) {
  return (
    <View style={{ width: '100%' }}>
      {list.map((t) => (
        <View key={t.key} style={st.feature}>
          <Text style={[st.login, { flex: 1 }]}>{t.name}</Text>
          <Text style={[st.time, t.seconds < 1 && { color: colors.muted, fontWeight: '400' }]}>{featureText(t.seconds)}</Text>
        </View>
      ))}
    </View>
  );
}

/** Thu gọn sẵn để danh sách dài vẫn dễ lướt, bấm vào mới hiện email và số liệu */
function AccountCard({ item }: { item: AccountRow }) {
  const [open, setOpen] = useState(false);
  const { title, login } = accountLabel(item);
  const usage = usageStats(item);
  return (
    <View style={st.card}>
      <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityState={{ expanded: open }} aria-expanded={open} style={st.top}>
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={st.name}>{title}</Text>
          <Text style={st.meta}>
            Đăng ký {vnDateTime(item.created_at)} · {methodLabel(item)}
          </Text>
        </View>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={20} color={colors.muted} />
      </Pressable>
      {open && (
        <View style={st.detail}>
          {!!login && <Text style={st.login}>{login}</Text>}
          {usage ? (
            <>
              <View style={st.stats}>
                {usage.stats.map((s) => (
                  <View key={s.label} style={st.stat}>
                    <Text style={st.meta}>{s.label}</Text>
                    <Text style={st.value}>{s.value}</Text>
                    {!!s.note && <Text style={st.meta}>{s.note}</Text>}
                  </View>
                ))}
              </View>
              <Text style={[st.moreText, { marginTop: 4 }]}>Thời gian từng tính năng</Text>
              <Features list={usage.features} />
            </>
          ) : (
            <Text style={st.meta}>Chưa có dữ liệu sử dụng</Text>
          )}
        </View>
      )}
    </View>
  );
}

const st = StyleSheet.create({
  page: { padding: 16, paddingBottom: 32, gap: 10, width: '100%', maxWidth: 720, alignSelf: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  count: { fontSize: 20, fontWeight: '800', color: colors.green },
  lead: { fontSize: 15, lineHeight: 22, color: colors.muted, textAlign: 'center' },
  error: { fontSize: 14, lineHeight: 20, fontWeight: '600', color: '#A33' },
  button: { minHeight: 44, borderRadius: 22, paddingHorizontal: 20, backgroundColor: colors.green, justifyContent: 'center' },
  buttonText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  search: { borderWidth: 1, borderColor: colors.line, backgroundColor: '#fff', borderRadius: 999, paddingHorizontal: 16, paddingVertical: 10, fontSize: 16, color: colors.ink },
  card: { backgroundColor: colors.card, borderRadius: radius, borderWidth: 1, borderColor: colors.line },
  name: { fontSize: 16, lineHeight: 22, fontWeight: '700', color: colors.ink },
  login: { fontSize: 14, lineHeight: 20, color: colors.ink },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14 },
  detail: { gap: 10, marginHorizontal: 14, paddingTop: 10, paddingBottom: 14, borderTopWidth: 1, borderTopColor: colors.line },
  stats: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 10 },
  export: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  more: { width: '100%', minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: colors.line },
  moreText: { fontSize: 14, lineHeight: 20, fontWeight: '700', color: colors.green },
  feature: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 6 },
  time: { fontSize: 14, lineHeight: 20, fontWeight: '700', color: colors.ink },
  summary: { flexDirection: 'row', flexWrap: 'wrap', padding: 14, rowGap: 12 },
  big: { fontSize: 20, lineHeight: 27, fontWeight: '800', color: colors.green },
  stat: { width: '50%', paddingRight: 8 },
  value: { fontSize: 16, lineHeight: 22, fontWeight: '700', color: colors.green },
  meta: { fontSize: 13, lineHeight: 19, color: colors.muted },
});
