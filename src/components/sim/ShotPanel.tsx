import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../../lib/theme';
import { playable } from '../../sim/bag.ts';
import { KIND_LABEL, SIM } from '../../sim/config.ts';
import { hit, kindsAt, NO_LUCK, plan, type World } from '../../sim/engine.ts';
import { aimText, caddieText, clubLine, far, near, slopeText } from '../../sim/text.ts';
import type { Ball, Choice, Club, ClubGroup, ShotKind, Unit } from '../../sim/types.ts';
import { Slider } from './Slider';
import { tr } from '../../i18n/core.ts';
import { useLang } from '../../i18n/useLang';

/** Mỗi hàng một nhóm gậy, để thấy cả túi cùng lúc mà không phải cuộn ngang */
const ROWS: ClubGroup[][] = [['driver', 'wood', 'hybrid'], ['long', 'mid'], ['wedge']];

export function ShotPanel({ world, ball, choice, unit, caddie, side, wide, onChoice, onKind, onCaddie }: {
  world: World;
  ball: Ball;
  choice: Choice;
  unit: Unit;
  caddie: boolean;
  /** Nửa bề ngang vùng bóng dễ rơi (yard) */
  side: number;
  /** Bảng nằm cạnh bản đồ, đủ chỗ hiện cả túi gậy */
  wide: boolean;
  onChoice: (c: Choice) => void;
  onKind: (k: ShotKind) => void;
  onCaddie: () => void;
}) {
  useLang();
  const kinds = kindsAt(world.hole, ball);
  const p = plan(world.bag, choice);
  const putt = choice.kind === 'putt';
  const step = putt ? 1 / (SIM.puttMax * 3) : 0.01;
  const full = choice.kind === 'full';
  const min = putt ? step : 0.05;
  // Putt ngắn thì thang kéo cũng ngắn lại để chỉnh được từng foot
  const far2 = Math.hypot(ball.x - world.hole.pin.x, ball.y - world.hole.pin.y);
  const max = putt ? Math.min(1, Math.max(12 * step, Math.ceil((far2 * 2.2) / SIM.puttMax / step) * step)) : 1;
  const nudgeAim = putt ? 0.5 : 1;
  const clubs = playable(world.bag);

  const [picking, setPicking] = useState(false);
  const index = clubs.findIndex((c) => c.id === choice.club);
  const pickClub = (c: Club | undefined) => {
    setPicking(false);
    if (c) onChoice({ ...choice, club: c.id });
  };

  const reach = putt ? near(p.roll, unit) : far(p.carry + p.roll, unit);
  const detail = putt ? slopeText(world.hole, choice.aim) : tr('bay {0}, lăn {1}', far(p.carry, unit), far(p.roll, unit));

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
      {full && !wide && (
        <View style={st.line}>
          <Step sign="‹" label={tr('Gậy dài hơn')} disabled={index <= 0} onPress={() => pickClub(clubs[index - 1])} />
          <Pressable onPress={() => setPicking(!picking)} style={st.current} accessibilityRole="button" accessibilityState={{ expanded: picking }} accessibilityHint={tr('Mở để chọn trong cả túi gậy')}>
            <Text style={st.currentName}>
              {tr(clubs[index]?.name ?? '')} {picking ? '▴' : '▾'}
            </Text>
            <Text style={st.currentReach}>{tr('Bay {0}, lăn {1}', far(p.carry, unit), far(p.roll, unit))}</Text>
          </Pressable>
          <Step sign="›" label={tr('Gậy ngắn hơn')} disabled={index === clubs.length - 1} onPress={() => pickClub(clubs[index + 1])} />
        </View>
      )}
      {full && (wide || picking) && (
        <View style={{ gap: 6 }}>
          {ROWS.map((groups) => clubs.filter((c) => groups.includes(c.group)))
            .filter((row) => row.length)
            .map((row) => (
              <View key={row[0].id} style={st.clubs}>
                {row.map((c) => {
                  const on = c.id === choice.club;
                  return (
                    <Pressable key={c.id} onPress={() => pickClub(c)} style={[st.club, on && st.clubOn]} accessibilityRole="button" accessibilityState={{ selected: on }}>
                      <Text style={[st.clubName, on && { color: '#fff' }]} numberOfLines={1}>
                        {tr(c.name)}
                      </Text>
                      <Text style={[st.clubCarry, on && { color: '#D7EBDD' }]}>{clubLine(c, unit)}</Text>
                    </Pressable>
                  );
                })}
              </View>
            ))}
        </View>
      )}
      {full && wide && (
        <View style={st.facts}>
          <Fact label={tr('Bay')} value={far(p.carry, unit)} />
          <Fact label={tr('Lăn')} value={far(p.roll, unit)} />
          <Fact label={tr('Dễ lệch')} value={`±${far(side, unit)}`} />
        </View>
      )}
      {!full && (
        <View style={st.line}>
          <Text style={st.label}>{putt ? tr('Tầm putt') : tr('Tầm đánh')}</Text>
          <Text style={st.value}>{reach}</Text>
          <Text style={st.sub} numberOfLines={1}>{detail}</Text>
        </View>
      )}
      {!full && (
        <View style={st.line}>
          <Step sign="−" label={tr('Giảm tầm đánh')} onPress={() => onChoice({ ...choice, power: Math.max(min, choice.power - step) })} />
          <Slider label={tr('Tầm đánh')} text={reach} value={Math.min(max, choice.power)} min={min} max={max} step={step} onChange={(v) => onChoice({ ...choice, power: v })} />
          <Step sign="+" label={tr('Tăng tầm đánh')} onPress={() => onChoice({ ...choice, power: Math.min(max, choice.power + step) })} />
        </View>
      )}
      <View style={st.line}>
        <Step sign="‹" label={tr('Ngắm sang trái')} onPress={() => onChoice({ ...choice, aim: choice.aim - nudgeAim })} />
        <Text style={[st.aim, { flex: 1 }]}>{aimText(world.hole, ball, choice.aim, unit)}</Text>
        <Step sign="›" label={tr('Ngắm sang phải')} onPress={() => onChoice({ ...choice, aim: choice.aim + nudgeAim })} />
      </View>
      {!putt && (
        <Pressable onPress={onCaddie} style={st.caddie} accessibilityRole="switch" accessibilityState={{ checked: caddie }}>
          <Text style={st.caddieText}>{caddie ? caddieText(hit(world, ball, choice, NO_LUCK), world, choice, unit) : tr('Tự tính gió và lie, hoặc bấm để hỏi caddie')}</Text>
        </Pressable>
      )}
    </View>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={st.label}>{label}</Text>
      <Text style={st.fact}>{value}</Text>
    </View>
  );
}

function Step({ sign, label, disabled = false, onPress }: { sign: string; label: string; disabled?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} style={({ pressed }) => [st.step, disabled && { opacity: 0.35 }, pressed && { backgroundColor: colors.greenSoft }]} accessibilityRole="button" accessibilityLabel={label}>
      <Text style={st.stepText}>{sign}</Text>
    </Pressable>
  );
}

const st = StyleSheet.create({
  kinds: { flexDirection: 'row', backgroundColor: colors.greenSoft, borderRadius: 12, padding: 3 },
  kind: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 10 },
  kindOn: { backgroundColor: '#fff' },
  kindText: { fontWeight: '700', fontSize: 15, color: colors.muted },
  clubs: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  club: { flexGrow: 1, flexBasis: 50, height: 50, paddingHorizontal: 2, borderRadius: 12, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff' },
  clubOn: { backgroundColor: colors.green, borderColor: colors.green },
  clubName: { fontSize: 15, fontWeight: '700', color: colors.ink },
  clubCarry: { fontSize: 13, color: colors.muted },
  current: { flex: 1, minHeight: 50, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: colors.greenSoft },
  currentName: { fontSize: 18, lineHeight: 23, fontWeight: '800', color: colors.green },
  currentReach: { fontSize: 14, lineHeight: 19, color: colors.ink },
  facts: { flexDirection: 'row', gap: 8, paddingVertical: 6 },
  fact: { fontSize: 20, fontWeight: '800', color: colors.green },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  label: { fontSize: 15, color: colors.muted },
  value: { fontSize: 22, fontWeight: '800', color: colors.green },
  sub: { flex: 1, textAlign: 'right', fontSize: 14, color: colors.ink },
  aim: { textAlign: 'center', fontSize: 15, fontWeight: '600', color: colors.ink },
  step: { width: 48, height: 48, borderRadius: 24, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff' },
  stepText: { fontSize: 24, lineHeight: 28, color: colors.green, fontWeight: '600' },
  caddie: { minHeight: 44, justifyContent: 'center', borderRadius: 10, backgroundColor: colors.warn, paddingHorizontal: 12, paddingVertical: 8 },
  caddieText: { fontSize: 14, lineHeight: 19, color: colors.ink },
});
