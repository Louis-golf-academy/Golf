import { useEffect, useRef, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, radius } from '../../lib/theme';
import { playable } from '../../sim/bag.ts';
import { KIND_LABEL, SIM } from '../../sim/config.ts';
import { hit, kindsAt, NO_LUCK, plan, type World } from '../../sim/engine.ts';
import { aimText, caddieText, clubLine, far, near, slopeText } from '../../sim/text.ts';
import type { Ball, Choice, ShotKind, Unit } from '../../sim/types.ts';
import { Slider } from './Slider';

const CLUB_W = 78;

export function ShotPanel({ world, ball, choice, unit, caddie, onChoice, onKind, onCaddie, onHit }: {
  world: World;
  ball: Ball;
  choice: Choice;
  unit: Unit;
  caddie: boolean;
  onChoice: (c: Choice) => void;
  onKind: (k: ShotKind) => void;
  onCaddie: () => void;
  onHit: () => void;
}) {
  const kinds = kindsAt(world.hole, ball);
  const p = plan(world.bag, choice);
  const putt = choice.kind === 'putt';
  const step = putt ? 1 / (SIM.puttMax * 3) : 0.01;
  const min = choice.kind === 'full' ? SIM.minFullPower : putt ? step : 0.05;
  // Putt ngắn thì thang lực cũng ngắn lại để chỉnh được từng foot
  const far2 = Math.hypot(ball.x - world.hole.pin.x, ball.y - world.hole.pin.y);
  const max = putt ? Math.min(1, Math.max(12 * step, Math.ceil((far2 * 2.2) / SIM.puttMax / step) * step)) : 1;
  const nudgeAim = putt ? 0.5 : 1;
  const clubs = playable(world.bag);

  const list = useRef<ComponentRef<typeof ScrollView>>(null);
  const index = clubs.findIndex((c) => c.id === choice.club);
  useEffect(() => {
    // Chỉ cuộn khi tới lượt mới, không giật lúc đang chọn gậy
    list.current?.scrollTo({ x: Math.max(0, index * (CLUB_W + 8) - 110), animated: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ball, choice.kind]);

  const power = putt ? near(p.roll, unit) : `${Math.round(choice.power * 100)}%`;
  const reach = putt ? slopeText(world.hole, choice.aim) : `bay ${far(p.carry, unit)}, lăn ${far(p.roll, unit)}`;

  return (
    <View style={{ gap: 8 }}>
      {kinds.length > 1 && (
        <View style={st.kinds} accessibilityRole="tablist">
          {kinds.map((k) => (
            <Pressable key={k} onPress={() => onKind(k)} style={[st.kind, k === choice.kind && st.kindOn]} accessibilityRole="tab" accessibilityState={{ selected: k === choice.kind }}>
              <Text style={[st.kindText, k === choice.kind && { color: colors.green }]}>{KIND_LABEL[k]}</Text>
            </Pressable>
          ))}
        </View>
      )}
      {choice.kind === 'full' && (
        <ScrollView ref={list} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {clubs.map((c) => {
            const on = c.id === choice.club;
            return (
              <Pressable key={c.id} onPress={() => onChoice({ ...choice, club: c.id })} style={[st.club, on && st.clubOn]} accessibilityRole="button" accessibilityState={{ selected: on }}>
                <Text style={[st.clubName, on && { color: '#fff' }]} numberOfLines={1}>{c.name}</Text>
                <Text style={[st.clubCarry, on && { color: '#D7EBDD' }]}>{clubLine(c, unit)}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      )}
      <View style={st.line}>
        <Text style={st.label}>Lực</Text>
        <Text style={st.value}>{power}</Text>
        <Text style={st.sub} numberOfLines={1}>{reach}</Text>
      </View>
      <View style={st.line}>
        <Step sign="−" label="Giảm lực" onPress={() => onChoice({ ...choice, power: Math.max(min, choice.power - step) })} />
        <Slider label="Lực đánh" text={power} value={Math.min(max, choice.power)} min={min} max={max} step={step} onChange={(v) => onChoice({ ...choice, power: v })} />
        <Step sign="+" label="Tăng lực" onPress={() => onChoice({ ...choice, power: Math.min(max, choice.power + step) })} />
      </View>
      <View style={st.line}>
        <Step sign="‹" label="Ngắm sang trái" onPress={() => onChoice({ ...choice, aim: choice.aim - nudgeAim })} />
        <Text style={[st.aim, { flex: 1 }]}>{aimText(world.hole, ball, choice.aim, unit)}</Text>
        <Step sign="›" label="Ngắm sang phải" onPress={() => onChoice({ ...choice, aim: choice.aim + nudgeAim })} />
      </View>
      {!putt && (
        <Pressable onPress={onCaddie} style={st.caddie} accessibilityRole="switch" accessibilityState={{ checked: caddie }}>
          <Text style={st.caddieText}>{caddie ? caddieText(hit(world, ball, choice, NO_LUCK), world, choice, unit) : 'Tự tính gió và lie, hoặc bấm để hỏi caddie'}</Text>
        </Pressable>
      )}
      <Pressable onPress={onHit} style={({ pressed }) => [st.hit, pressed && { opacity: 0.85 }]} accessibilityRole="button">
        <Text style={st.hitText}>{putt ? 'Putt' : 'Đánh'}</Text>
      </Pressable>
    </View>
  );
}

function Step({ sign, label, onPress }: { sign: string; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [st.step, pressed && { backgroundColor: colors.greenSoft }]} accessibilityRole="button" accessibilityLabel={label}>
      <Text style={st.stepText}>{sign}</Text>
    </Pressable>
  );
}

const st = StyleSheet.create({
  kinds: { flexDirection: 'row', backgroundColor: colors.greenSoft, borderRadius: 12, padding: 3 },
  kind: { flex: 1, minHeight: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 10 },
  kindOn: { backgroundColor: '#fff' },
  kindText: { fontWeight: '700', fontSize: 15, color: colors.muted },
  club: { width: CLUB_W, height: 52, borderRadius: 12, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff' },
  clubOn: { backgroundColor: colors.green, borderColor: colors.green },
  clubName: { fontSize: 15, fontWeight: '700', color: colors.ink },
  clubCarry: { fontSize: 13, color: colors.muted },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  label: { fontSize: 15, color: colors.muted },
  value: { fontSize: 22, fontWeight: '800', color: colors.green },
  sub: { flex: 1, textAlign: 'right', fontSize: 14, color: colors.ink },
  aim: { textAlign: 'center', fontSize: 15, fontWeight: '600', color: colors.ink },
  step: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff' },
  stepText: { fontSize: 24, lineHeight: 28, color: colors.green, fontWeight: '600' },
  caddie: { minHeight: 40, justifyContent: 'center', borderRadius: 10, backgroundColor: colors.warn, paddingHorizontal: 12, paddingVertical: 8 },
  caddieText: { fontSize: 14, lineHeight: 19, color: colors.ink },
  hit: { minHeight: 52, borderRadius: radius, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center' },
  hitText: { fontSize: 19, fontWeight: '800', color: colors.ink },
});
