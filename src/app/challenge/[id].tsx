import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Text, View } from 'react-native';
import { DrillCounter } from '../../components/DrillCounter';
import { Gate } from '../../components/social/Gate';
import { Avatar, Btn, ErrorText, LoadPage, Section, ui } from '../../components/social/ui';
import { drillOf } from '../../content/drills';
import { confirmDestructive } from '../../lib/confirm';
import { useProgress } from '../../lib/progress';
import { useAction, useLoad, useSocial } from '../../lib/social';
import { rpc } from '../../lib/socialApi';
import { challengeSub, challengeTitle, headline, holesText, isOpen, leftText, minePlayer, parSum, ranking, scoreText, tips, type Challenge, type Player } from '../../lib/socialRules.ts';
import { colors } from '../../lib/theme';
import { holeOf } from '../../sim/holes.ts';

const LIVE_MS = 20_000;

export default function ChallengeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <>
      <Stack.Screen options={{ title: 'Thử thách' }} />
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

const STATUS: Record<Player['status'], string> = { invited: 'Chưa trả lời', accepted: 'Đã nhận lời', declined: 'Từ chối', expired: 'Hết hạn mời', withdrawn: 'Đã rời', playing: 'Đang chơi', finished: 'Đã xong', dnf: 'Bỏ cuộc' };

function Lobby({ c, go, busy, error }: { c: Challenge; go: (name: string, args?: Record<string, unknown>) => Promise<boolean>; busy: boolean; error: string | null }) {
  const me = minePlayer(c);
  const host = c.players.find((p) => p.host);
  const pending = c.players.some((p) => p.status === 'invited');
  const ready = c.joined >= 2;
  return (
    <>
      <View style={ui.green}>
        <Text style={ui.gold}>{me.status === 'invited' ? `${host?.name ?? 'Bạn'} thách đấu bạn` : 'Mỗi người chơi lúc rảnh'}</Text>
        <Text style={ui.white}>{challengeTitle(c)}</Text>
        <Text style={ui.onGreen}>{challengeSub(c)}</Text>
        <Text style={[ui.onGreen, { fontWeight: '800', color: '#fff' }]}>{leftText(c.deadline)}</Text>
      </View>

      <View style={ui.card}>
        <Text style={ui.head}>Luật chơi</Text>
        {c.kind === 'sim' ? (
          <Text style={ui.text}>
            {holesText(c.config.holes)}, par {parSum(c.config.holes)}. Túi gậy chuẩn, cùng gió {c.config.winds.map((w) => `${w.speed} mph`).join(', ')}. Mỗi người chơi một lượt, không đánh lại. Mỗi hố tối đa gấp đôi par. Ít gậy nhất thắng, bằng nhau thì đồng hạng.
          </Text>
        ) : (
          <Text style={ui.text}>{drillOf(c.config.drill)?.how} Nộp kết quả một lần. Ai đạt nhiều hơn thì thắng, bằng nhau thì đồng hạng.</Text>
        )}
        <Text style={ui.muted}>Điểm được giữ kín tới khi mọi người chơi xong hoặc hết hạn. Đã vào chơi mà bỏ thì tính là bỏ cuộc.</Text>
      </View>

      <Section title="Người chơi" note={`${c.joined}/${c.players.length} đã tham gia`} />
      <View style={[ui.card, { gap: 0, paddingVertical: 6 }]}>
        {c.players.map((p, i) => (
          <View key={i} style={[ui.row, { minHeight: 54 }]}>
            <Avatar name={p.name} size={38} />
            <Text style={[ui.strong, { flex: 1 }]}>
              {p.me ? 'Bạn' : p.name}
              {p.host ? <Text style={ui.muted}> · người tạo</Text> : null}
            </Text>
            <Text style={ui.muted}>{p.status === 'playing' && c.kind === 'sim' ? `Đang chơi, xong ${p.holes}/${c.config.holes.length} hố` : STATUS[p.status]}</Text>
          </View>
        ))}
      </View>

      <ErrorText text={error} />
      {me.status === 'invited' && (
        <>
          <Btn text="Nhận lời" disabled={busy} onPress={() => go('challenge_answer', { p_accept: true })} />
          <Btn quiet text="Từ chối" disabled={busy} onPress={() => go('challenge_answer', { p_accept: false })} />
        </>
      )}
      {me.status === 'declined' && <Text style={ui.text}>Bạn đã từ chối thử thách này.</Text>}
      {me.status === 'withdrawn' && <Text style={ui.text}>Bạn đã rời thử thách này.</Text>}
      {(me.status === 'accepted' || me.status === 'playing') &&
        (!ready ? (
          <Text style={[ui.text, { fontWeight: '700' }]}>Chờ ít nhất một người bạn nhận lời là bắt đầu được.</Text>
        ) : c.kind === 'sim' ? (
          <Btn icon="golf-outline" text={me.status === 'playing' ? 'Chơi tiếp' : 'Bắt đầu phần chơi'} onPress={() => router.push({ pathname: '/duel/[id]', params: { id: c.id } })} />
        ) : (
          <Submit c={c} busy={busy} onSubmit={(hit) => go('challenge_submit', { p_hit: hit })} />
        ))}
      {me.status === 'finished' && (
        <View style={ui.card}>
          <Text style={ui.head}>Kết quả của bạn: {scoreText(c, me.score!)}</Text>
          <Text style={ui.muted}>Bảng xếp hạng mở khi mọi người chơi xong hoặc hết hạn.</Text>
        </View>
      )}
      {me.status === 'dnf' && <Text style={ui.text}>Bạn đã bỏ cuộc ở trận này.</Text>}

      {c.host && pending && ready && <Btn quiet disabled={busy} text="Đóng lời mời chưa trả lời" onPress={() => go('challenge_host', { p_action: 'close' })} />}
      {c.host && !c.started && <Btn quiet danger disabled={busy} text="Hủy thử thách" onPress={() => confirmDestructive('Hủy thử thách', 'Hủy thử thách này cho tất cả mọi người?', 'Hủy thử thách', () => go('challenge_host', { p_action: 'cancel' }))} />}
      {me.status === 'playing' && <Btn quiet danger disabled={busy} text="Bỏ cuộc" onPress={() => confirmDestructive('Bỏ cuộc', 'Bỏ cuộc? Bạn không được xếp hạng và không chơi lại lượt này được.', 'Bỏ cuộc', () => go('challenge_leave'))} />}
      {me.status === 'accepted' && !(c.host && !c.started) && <Btn quiet danger disabled={busy} text="Rời thử thách" onPress={() => confirmDestructive('Rời thử thách', 'Rời thử thách này? Bạn không tham gia lại được.', 'Rời', () => go('challenge_leave'))} />}
    </>
  );
}

function Submit({ c, busy, onSubmit }: { c: Challenge & { kind: 'drill' }; busy: boolean; onSubmit: (hit: number) => Promise<boolean> }) {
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
      <Text style={ui.head}>Tập đủ {drill.of} lần rồi ghi kết quả</Text>
      <DrillCounter drill={{ ...drill, of: c.config.of, target: c.config.target }} value={hit} onChange={setHit} big />
      <Btn disabled={busy || hit === null} text={hit === null ? 'Nhập kết quả' : `Nộp ${hit}/${c.config.of}, chỉ một lần`} onPress={() => confirmDestructive('Nộp kết quả', `Nộp ${hit}/${c.config.of}? Nộp rồi không sửa được.`, 'Nộp', save)} />
    </View>
  );
}

function Results({ c }: { c: Challenge }) {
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
      <Section title={scored ? 'Bảng kết quả' : 'Người chơi'} note={c.kind === 'sim' ? 'Mô phỏng' : 'Tự ghi nhận'} />
      <View style={[ui.card, { gap: 0, paddingVertical: 6 }]}>
        {ranking(c).map(({ player: p, place, tied }, i) => (
          <View key={i} style={[ui.row, { minHeight: 56 }]}>
            <Text style={[ui.big, { width: 30, textAlign: 'center' }]} accessibilityLabel={place ? `Hạng ${place}` : 'Không xếp hạng'}>{scored && place ? place : '–'}</Text>
            <View style={{ flex: 1 }}>
              <Text style={ui.strong}>{p.me ? 'Bạn' : p.name}</Text>
              {tied && <Text style={ui.muted}>Đồng hạng</Text>}
              {p.status === 'dnf' && c.kind === 'sim' && p.holes > 0 && <Text style={ui.muted}>Đã xong {p.holes} hố</Text>}
            </View>
            <Text style={ui.strong}>{p.status === 'finished' && p.score !== null ? scoreText(c, p.score) : p.status === 'dnf' ? 'Chưa hoàn thành' : STATUS[p.status]}</Text>
          </View>
        ))}
      </View>
      {c.kind === 'sim' && scored && c.players.some((p) => p.result) && <HoleTable c={c} />}
      {lessons.length > 0 && (
        <View style={ui.card}>
          <Text style={ui.head}>Nên xem lại</Text>
          {lessons.map((t) => (
            <View key={t.text} style={{ gap: 6 }}>
              <Text style={ui.text}>{t.text}</Text>
              <Btn small quiet text={`Ôn buổi ${t.lesson}`} onPress={() => router.push({ pathname: '/lesson/[id]', params: { id: String(t.lesson) } })} />
            </View>
          ))}
        </View>
      )}
      <Btn icon="refresh" text="Đấu lại" onPress={() => router.push({ pathname: '/challenge/new', params: { from: c.id } })} />
      {scored && me.status === 'finished' && <Btn quiet icon="share-social-outline" text="Chia sẻ kết quả của tôi" onPress={share} />}
    </>
  );
}

function HoleTable({ c }: { c: Challenge & { kind: 'sim' } }) {
  const done = c.players.filter((p) => p.result);
  const cell = { width: 46, textAlign: 'center' as const };
  return (
    <View style={ui.card}>
      <Text style={ui.head}>Từng hố</Text>
      <View style={ui.row}>
        <Text style={[ui.muted, { flex: 1 }]}>Hố</Text>
        {c.config.holes.map((h) => <Text key={h} style={[ui.muted, cell]}>{holesText([h]).replace('Hố ', '')}</Text>)}
      </View>
      <View style={ui.row}>
        <Text style={[ui.muted, { flex: 1 }]}>Par</Text>
        {c.config.holes.map((h) => <Text key={h} style={[ui.muted, cell]}>{holeOf(h).par}</Text>)}
      </View>
      {done.map((p, i) => (
        <View key={i} style={ui.row}>
          <Text style={[ui.text, { flex: 1 }]} numberOfLines={1}>{p.me ? 'Bạn' : p.name}</Text>
          {p.result!.holes.map((h) => {
            const d = h.strokes - holeOf(h.hole).par;
            return <Text key={h.hole} style={[ui.strong, cell, d < 0 && { color: '#B3261E' }, d === 0 && { color: colors.greenMid }]}>{h.strokes}{h.pickup ? '*' : ''}</Text>;
          })}
        </View>
      ))}
      {done.some((p) => p.result!.holes.some((h) => h.pickup)) && <Text style={ui.muted}>* chạm giới hạn gậy nên nhặt bóng</Text>}
    </View>
  );
}
