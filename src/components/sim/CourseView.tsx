import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../../lib/theme';
import { bearing, dir, dist, nextTarget, plan, spreadOf, type Result, type World } from '../../sim/engine.ts';
import { terrainOf } from '../../sim/terrain.ts';
import { far, near, SURFACE_LABEL, toUnit, windSide, windText } from '../../sim/text.ts';
import type { Ball, Choice, Pt, Unit } from '../../sim/types.ts';
import { HoleMap } from './HoleMap';
import { tr } from '../../i18n/core.ts';
import { useLang } from '../../i18n/useLang';

/** Bản đồ hố đang đánh với khoảng cách, gió và nút xem cả hố. Dùng chung cho chơi một mình và thi đấu */
export function CourseView({ world, unit, ball, choice, stroke, waiting, played, trail, start, whole, still, onWhole, onAim, onLanded }: {
  world: World;
  unit: Unit;
  ball: Ball;
  choice: Choice;
  /** Số thứ tự cú đang đánh */
  stroke: number;
  /** Đang chờ người chơi ngắm và đánh */
  waiting: boolean;
  /** Cú vừa đánh, để diễn đường bóng */
  played: { from: Ball; choice: Choice; result: Result } | null;
  trail: { from: Pt; to: Pt }[];
  start: Pt;
  whole: boolean;
  still: boolean;
  onWhole: () => void;
  onAim: (deg: number) => void;
  onLanded: () => void;
}) {
  useLang();
  const { hole } = world;
  const here = played ? played.from : ball;

  const viewNow = (): { pts: Pt[]; margin: number } => {
    if (whole) return { pts: [start, ...(hole.path ?? []), hole.pin], margin: 24 };
    if (played) {
      const d = dist(played.from, played.result.end);
      return { pts: [played.from, played.result.land, played.result.end, ...(d < 40 ? [hole.pin] : [])], margin: d < 40 ? Math.max(1.5, d * 0.25) : 30 };
    }
    const d = dist(ball, hole.pin);
    if (d < 260) return { pts: [ball, hole.pin], margin: Math.max(1.2, Math.min(28, d * 0.3)) };
    const b = dir(bearing(ball, nextTarget(hole, ball)));
    return { pts: [ball, { x: ball.x + b.x * 265, y: ball.y + b.y * 265 }], margin: 20 };
  };
  const view = viewNow();
  const p = plan(world.bag, choice);
  const sd = spreadOf(world, ball.surface, choice);
  const left = dist(here, hole.pin);
  const t = terrainOf(hole);
  const rise = Math.round(toUnit(t.elevationAt(hole.pin.y) - t.elevationAt(here.y), unit));
  const onGreen = here.surface === 'green';

  return (
    <HoleMap
      hole={hole}
      unit={unit}
      ball={ball}
      view={view.pts}
      viewMargin={view.margin}
      aim={waiting ? { deg: choice.aim, carry: p.carry, total: p.carry + p.roll, side: sd.side, long: sd.long } : null}
      onAim={onAim}
      trail={trail}
      shot={played ? { from: played.from, aim: played.choice.aim, result: played.result } : null}
      still={still}
      onLanded={onLanded}
    >
      <View style={st.hud} pointerEvents="none">
        <View style={st.pill}>
          <Text style={st.pillBig}>{onGreen ? near(left, unit) : far(left, unit)}</Text>
          <Text style={st.pillText}>
            {hole.name.replace(tr('Long Biên '), tr('Hố '))} · par {hole.par}
          </Text>
          <Text style={st.pillText}>{tr('Cú {0} · {1}{2}', stroke, SURFACE_LABEL[here.surface], !onGreen && rise ? tr(' · cờ {0} hơn {1} {2}', rise > 0 ? 'cao' : tr('thấp'), Math.abs(rise), unit) : '')}</Text>
        </View>
        <View style={[st.pill, st.wind]} accessibilityLabel={tr('Gió {0}, {1}', windText(world.wind, unit), windSide(world.wind, choice.aim))}>
          <Text style={[st.windArrow, { transform: [{ rotate: `${world.wind.to}deg` }] }]}>↑</Text>
          <View>
            <Text style={st.pillText}>{tr('Gió')}</Text>
            <Text style={st.windText}>{windText(world.wind, unit)}</Text>
          </View>
        </View>
      </View>
      {waiting && !onGreen && (
        <>
          {choice.kind === 'full' && (
            <View style={st.legend} pointerEvents="none">
              <View style={st.legendSpot} />
              <Text style={st.legendText}>{tr('Vùng dễ rơi')}</Text>
            </View>
          )}
          <Pressable onPress={onWhole} style={st.zoom} accessibilityRole="button">
            <Text style={st.zoomText}>{whole ? tr('Xem gần') : tr('Xem cả hố')}</Text>
          </Pressable>
        </>
      )}
    </HoleMap>
  );
}

const st = StyleSheet.create({
  hud: { position: 'absolute', left: 10, right: 10, top: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  pill: { backgroundColor: 'rgba(12,40,26,0.82)', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 7, flexShrink: 1 },
  pillBig: { color: '#fff', fontSize: 20, lineHeight: 24, fontWeight: '800' },
  pillText: { color: '#E4F1E8', fontSize: 13, lineHeight: 18 },
  wind: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 0 },
  windArrow: { color: '#FFE08A', fontSize: 28, lineHeight: 34, width: 34, height: 34, textAlign: 'center', fontWeight: '800' },
  windText: { color: '#fff', fontSize: 15, fontWeight: '800' },
  legend: { position: 'absolute', left: 10, bottom: 26, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(12,40,26,0.82)', borderRadius: 14, paddingHorizontal: 10, paddingVertical: 5 },
  legendSpot: { width: 20, height: 11, borderRadius: 6, borderWidth: 1, borderColor: 'rgba(255,255,255,0.8)', backgroundColor: 'rgba(255,255,255,0.35)' },
  legendText: { color: '#fff', fontSize: 13, lineHeight: 18 },
  zoom: { position: 'absolute', right: 10, bottom: 26, minHeight: 44, justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.94)', borderRadius: 20, paddingHorizontal: 14 },
  zoomText: { color: colors.green, fontWeight: '700', fontSize: 14 },
});
