import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Text, View } from 'react-native';
import { DrillCounter } from '../../components/DrillCounter';
import { Gate } from '../../components/social/Gate';
import { Avatar, Btn, ErrorText, LoadPage, Section, ui } from '../../components/social/ui';
import { drillOf } from '../../content/drills';
import { confirmDestructive } from '../../lib/confirm';
import { openPaywall, usePremium } from '../../lib/premium';
import { useProgress } from '../../lib/progress';
import { useAction, useLoad, useSocial } from '../../lib/social';
import { rpc } from '../../lib/socialApi';
import { challengeSub, challengeTitle, headline, holesText, isOpen, leftText, minePlayer, parSum, ranking, scoreText, tips, type Challenge, type Player } from '../../lib/socialRules.ts';
import { colors } from '../../lib/theme';
import { holeOf } from '../../sim/holes.ts';
import { tr } from '../../i18n/core.ts';
import { useLang } from '../../i18n/useLang';

const LIVE_MS = 20_000;

export default function ChallengeScreen() {
  useLang();
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <>
      <Stack.Screen options={{ title: tr('Thử thách') }} />
      <Gate>
        <Detail id={id} />
      </Gate>
    </>
  );
}

function Detail({ id }: { id: string }) {
  const { refresh } = useSocial();
  const from = useLoad(useCallback(() => rpc<Challenge>('challenge_get', { p_id: id }), [id]), LIVE_MS);
  const act = useAction();
  const go = (name: string, args: Record<string, unknown> = {}) =>
    act.run(async () => {
      from.set(await rpc<Challenge>(name, { p_id: id, ...args }));
      refresh();
    });
  return <LoadPage from={from}>{(c) => (isOpen(c) ? <Lobby c={c} go={go} busy={act.busy} error={act.error} /> : <Results c={c} />)}</LoadPage>;
}

const STATUS: Record<Player['status'], string> = { get invited() { return tr('Chưa trả lời'); }, get accepted() { return tr('Đã nhận lời'); }, get declined() { return tr('Từ chối'); }, get expired() { return tr('Hết hạn mời'); }, get withdrawn() { return tr('Đã rời'); }, get playing() { return tr('Đang chơi'); }, get finished() { return tr('Đã xong'); }, get dnf() { return tr('Bỏ cuộc'); } };

function Lobby({ c, go, busy, error }: { c: Challenge; go: (name: string, args?: Record<string, unknown>) => Promise<boolean>; busy: boolean; error: string | null }) {
  useLang();
  const { locked } = usePremium();
  const me = minePlayer(c);
  const host = c.players.find((p) => p.host);
  const pending = c.players.some((p) => p.status === 'invited');
  const ready = c.joined >= 2;
  return (
    <>
      <View style={ui.green}>
        <Text style={ui.gold}>{me.status === 'invited' ? tr('{0} thách đấu bạn', host?.name ?? tr('Bạn')) : tr('Mỗi người chơi lúc rảnh')}</Text>
        <Text style={ui.white}>{challengeTitle(c)}</Text>
        <Text style={ui.onGreen}>{challengeSub(c)}</Text>
        <Text style={[ui.onGreen, { fontWeight: '800', color: '#fff' }]}>{leftText(c.deadline)}</Text>
      </View>

      <View style={ui.card}>
        <Text style={ui.head}>{tr('Luật chơi')}</Text>
        {c.kind === 'sim' ? (
          <Text style={ui.text}>{tr('{0}, par {1}. Túi gậy chuẩn, cùng gió {2}. Mỗi người chơi một lượt, không đánh lại. Mỗi hố tối đa gấp đôi par. Ít gậy nhất thắng, bằng nhau thì đồng hạng.', holesText(c.config.holes), parSum(c.config.holes), c.config.winds.map((w) => `${w.speed} mph`).join(', '))}</Text>
        ) : (
          <Text style={ui.text}>{tr('{0} Nộp kết quả một lần. Ai đạt nhiều hơn thì thắng, bằng nhau thì đồng hạng.', drillOf(c.config.drill)?.how)}</Text>
        )}
        <Text style={ui.muted}>{tr('Điểm được giữ kín tới khi mọi người chơi xong hoặc hết hạn. Đã vào chơi mà bỏ thì tính là bỏ cuộc.')}</Text>
      </View>

      <Section title={tr('Người chơi')} note={tr('{0}/{1} đã tham gia', c.joined, c.players.length)} />
      <View style={[ui.card, { gap: 0, paddingVertical: 6 }]}>
        {c.players.map((p, i) => (
          <View key={i} style={[ui.row, { minHeight: 54 }]}>
            <Avatar name={p.name} size={38} />
            <Text style={[ui.strong, { flex: 1 }]}>
              {p.me ? tr('Bạn') : p.name}
              {p.host ? <Text style={ui.muted}>{tr(' · người tạo')}</Text> : null}
            </Text>
            <Text style={ui.muted}>{p.status === 'playing' && c.kind === 'sim' ? tr('Đang chơi, xong {0}/{1} hố', p.holes, c.config.holes.length) : STATUS[p.status]}</Text>
          </View>
        ))}
      </View>

      <ErrorText text={error} />
      {me.status === 'invited' && (
        <>
          <Btn text={tr('Nhận lời')} disabled={busy} onPress={() => (locked ? openPaywall({ kind: 'duel', title: challengeTitle(c), goal: challengeSub(c) }) : go('challenge_answer', { p_accept: true }))} />
          <Btn quiet text={tr('Từ chối')} disabled={busy} onPress={() => go('challenge_answer', { p_accept: false })} />
        </>
      )}
      {me.status === 'declined' && <Text style={ui.text}>{tr('Bạn đã từ chối thử thách này.')}</Text>}
      {me.status === 'withdrawn' && <Text style={ui.text}>{tr('Bạn đã rời thử thách này.')}</Text>}
      {(me.status === 'accepted' || me.status === 'playing') &&
        (!ready ? (
          <Text style={[ui.text, { fontWeight: '700' }]}>{tr('Chờ ít nhất một người bạn nhận lời là bắt đầu được.')}</Text>
        ) : c.kind === 'sim' ? (
          <Btn icon="golf-outline" text={me.status === 'playing' ? tr('Chơi tiếp') : tr('Bắt đầu phần chơi')} onPress={() => router.push({ pathname: '/duel/[id]', params: { id: c.id } })} />
        ) : (
          <Submit c={c} busy={busy} onSubmit={(hit) => go('challenge_submit', { p_hit: hit })} />
        ))}
      {me.status === 'finished' && (
        <View style={ui.card}>
          <Text style={ui.head}>{tr('Kết quả của bạn: {0}', scoreText(c, me.score!))}</Text>
          <Text style={ui.muted}>{tr('Bảng xếp hạng mở khi mọi người chơi xong hoặc hết hạn.')}</Text>
        </View>
      )}
      {me.status === 'dnf' && <Text style={ui.text}>{tr('Bạn đã bỏ cuộc ở trận này.')}</Text>}

      {c.host && pending && ready && <Btn quiet disabled={busy} text={tr('Đóng lời mời chưa trả lời')} onPress={() => go('challenge_host', { p_action: 'close' })} />}
      {c.host && !c.started && <Btn quiet danger disabled={busy} text={tr('Hủy thử thách')} onPress={() => confirmDestructive(tr('Hủy thử thách'), tr('Hủy thử thách này cho tất cả mọi người?'), tr('Hủy thử thách'), () => go('challenge_host', { p_action: 'cancel' }))} />}
      {me.status === 'playing' && <Btn quiet danger disabled={busy} text={tr('Bỏ cuộc')} onPress={() => confirmDestructive(tr('Bỏ cuộc'), tr('Bỏ cuộc? Bạn không được xếp hạng và không chơi lại lượt này được.'), tr('Bỏ cuộc'), () => go('challenge_leave'))} />}
      {me.status === 'accepted' && !(c.host && !c.started) && <Btn quiet danger disabled={busy} text={tr('Rời thử thách')} onPress={() => confirmDestructive(tr('Rời thử thách'), tr('Rời thử thách này? Bạn không tham gia lại được.'), tr('Rời'), () => go('challenge_leave'))} />}
    </>
  );
}

function Submit({ c, busy, onSubmit }: { c: Challenge & { kind: 'drill' }; busy: boolean; onSubmit: (hit: number) => Promise<boolean> }) {
  useLang();
  const { addScore } = useProgress();
  const [hit, setHit] = useState<number | null>(null);
  const drill = drillOf(c.config.drill);
  if (!drill) return null;
  const save = async () => {
    // Kết quả cũng vào nhật ký tập của mình, không phải nhập hai lần
    if (hit !== null && (await onSubmit(hit))) addScore(drill.id, hit, drill.of);
  };
  return (
    <View style={ui.card}>
      <Text style={ui.head}>{tr('Tập đủ {0} lần rồi ghi kết quả', drill.of)}</Text>
      <DrillCounter drill={{ ...drill, of: c.config.of, target: c.config.target }} value={hit} onChange={setHit} big />
      <Btn disabled={busy || hit === null} text={hit === null ? tr('Nhập kết quả') : tr('Nộp {0}/{1}, chỉ một lần', hit, c.config.of)} onPress={() => confirmDestructive(tr('Nộp kết quả'), tr('Nộp {0}/{1}? Nộp rồi không sửa được.', hit, c.config.of), tr('Nộp'), save)} />
    </View>
  );
}

function Results({ c }: { c: Challenge }) {
  useLang();
  const { newDuel } = usePremium();
  const me = minePlayer(c);
  const h = headline(c);
  const scored = c.status === 'completed' || c.status === 'no_contest';
  const lessons = c.kind === 'sim' && me.result ? tips(me.result.holes) : [];
  const share = () => {
    const post = c.kind === 'sim' ? { kind: 'sim', data: { holes: me.result!.holes, strokes: me.score, tee: c.config.tee } } : { kind: 'drill', data: { drill: c.config.drill, hit: me.score, of: c.config.of } };
    router.push({ pathname: '/share', params: { kind: post.kind, data: JSON.stringify(post.data), challenge: c.id } });
  };
  return (
    <>
      <View style={ui.green}>
        <Text style={ui.gold}>{challengeTitle(c)}</Text>
        <Text style={[ui.white, { fontSize: 28, lineHeight: 36 }]}>{h.title}</Text>
        {scored && me.score !== null && me.status === 'finished' && <Text style={[ui.white, { fontSize: 20 }]}>{scoreText(c, me.score)}</Text>}
        <Text style={ui.onGreen}>{h.note}</Text>
      </View>
      <Section title={scored ? tr('Bảng kết quả') : tr('Người chơi')} note={c.kind === 'sim' ? tr('Mô phỏng') : tr('Tự ghi nhận')} />
      <View style={[ui.card, { gap: 0, paddingVertical: 6 }]}>
        {ranking(c).map(({ player: p, place, tied }, i) => (
          <View key={i} style={[ui.row, { minHeight: 56 }]}>
            <Text style={[ui.big, { width: 30, textAlign: 'center' }]} accessibilityLabel={place ? tr('Hạng {0}', place) : tr('Không xếp hạng')}>{scored && place ? place : '–'}</Text>
            <View style={{ flex: 1 }}>
              <Text style={ui.strong}>{p.me ? tr('Bạn') : p.name}</Text>
              {tied && <Text style={ui.muted}>{tr('Đồng hạng')}</Text>}
              {p.status === 'dnf' && c.kind === 'sim' && p.holes > 0 && <Text style={ui.muted}>{tr('Đã xong {0} hố', p.holes)}</Text>}
            </View>
            <Text style={ui.strong}>{p.status === 'finished' && p.score !== null ? scoreText(c, p.score) : p.status === 'dnf' ? tr('Chưa hoàn thành') : STATUS[p.status]}</Text>
          </View>
        ))}
      </View>
      {c.kind === 'sim' && scored && c.players.some((p) => p.result) && <HoleTable c={c} />}
      {lessons.length > 0 && (
        <View style={ui.card}>
          <Text style={ui.head}>{tr('Nên xem lại')}</Text>
          {lessons.map((t) => (
            <View key={t.text} style={{ gap: 6 }}>
              <Text style={ui.text}>{t.text}</Text>
              <Btn small quiet text={tr('Ôn buổi {0}', t.lesson)} onPress={() => router.push({ pathname: '/lesson/[id]', params: { id: String(t.lesson) } })} />
            </View>
          ))}
        </View>
      )}
      <Btn icon="refresh" text={tr('Đấu lại')} onPress={() => newDuel({ from: c.id })} />
      {scored && me.status === 'finished' && <Btn quiet icon="share-social-outline" text={tr('Chia sẻ kết quả của tôi')} onPress={share} />}
    </>
  );
}

function HoleTable({ c }: { c: Challenge & { kind: 'sim' } }) {
  useLang();
  const done = c.players.filter((p) => p.result);
  const cell = { width: 46, textAlign: 'center' as const };
  return (
    <View style={ui.card}>
      <Text style={ui.head}>{tr('Từng hố')}</Text>
      <View style={ui.row}>
        <Text style={[ui.muted, { flex: 1 }]}>{tr('Hố')}</Text>
        {c.config.holes.map((h) => <Text key={h} style={[ui.muted, cell]}>{holesText([h]).replace(tr('Hố '), '')}</Text>)}
      </View>
      <View style={ui.row}>
        <Text style={[ui.muted, { flex: 1 }]}>Par</Text>
        {c.config.holes.map((h) => <Text key={h} style={[ui.muted, cell]}>{holeOf(h).par}</Text>)}
      </View>
      {done.map((p, i) => (
        <View key={i} style={ui.row}>
          <Text style={[ui.text, { flex: 1 }]} numberOfLines={1}>{p.me ? tr('Bạn') : p.name}</Text>
          {p.result!.holes.map((h) => {
            const d = h.strokes - holeOf(h.hole).par;
            return <Text key={h.hole} style={[ui.strong, cell, d < 0 && { color: '#B3261E' }, d === 0 && { color: colors.greenMid }]}>{h.strokes}{h.pickup ? '*' : ''}</Text>;
          })}
        </View>
      ))}
      {done.some((p) => p.result!.holes.some((h) => h.pickup)) && <Text style={ui.muted}>{tr('* chạm giới hạn gậy nên nhặt bóng')}</Text>}
    </View>
  );
}
