// Monthly spending bars (one series, one hue: the selected month is solid, the rest soft) and
// horizontal category bars with text labels. Identity is carried by labels, never by color.
import { useState } from 'react';
import { Platform, Pressable, Text, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Line, Path, Text as SvgText } from 'react-native-svg';

import type { MonthSpending } from '@/lib/analytics';
import { brl, c, monthLabel } from '@/theme';

const H = 150;
const AXIS = 22;
const FONT = Platform.OS === 'web' ? 'system-ui, sans-serif' : undefined;

/** Bar with 4px rounded top and a square base on the baseline. */
function barPath(x: number, y: number, w: number, h: number) {
  const r = Math.min(4, w / 2, h);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}

export function MonthlyBars({ months, selected, onSelect }: { months: MonthSpending[]; selected: string; onSelect: (m: string) => void }) {
  const [width, setWidth] = useState(0);
  const max = Math.max(...months.map((m) => m.total), 1);
  const slot = months.length ? width / months.length : 0;
  const barW = Math.min(36, slot * 0.6);
  const plotH = H - AXIS;

  return (
    <View onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)} accessibilityLabel="Gastos por mês">
      {width > 0 && (
        <Svg width={width} height={H}>
          <Line x1={0} x2={width} y1={plotH} y2={plotH} stroke={c.line} strokeWidth={1} />
          {months.map((m, i) => {
            const on = m.month === selected;
            return (
              <SvgText key={`l${m.month}`} x={i * slot + slot / 2} y={H - 6} fontSize={12} fontFamily={FONT} fill={on ? c.text : c.muted} fontWeight={on ? '700' : '400'} textAnchor="middle">
                {monthLabel(m.month)}
              </SvgText>
            );
          })}
          {months.map((m, i) => {
            const h = Math.max((m.total / max) * (plotH - 18), 2);
            const x = i * slot + (slot - barW) / 2;
            const on = m.month === selected;
            return <Path key={m.month} d={barPath(x, plotH - h - 1, barW, h)} fill={on ? c.bar : c.barSoft} />;
          })}
        </Svg>
      )}
      {/* hit targets wider than the bars */}
      <View style={{ position: 'absolute', inset: 0, flexDirection: 'row' }}>
        {months.map((m) => (
          <Pressable
            key={m.month}
            style={{ flex: 1 }}
            onPress={() => onSelect(m.month)}
            accessibilityRole="button"
            accessibilityLabel={`${monthLabel(m.month)}: ${brl(m.total)}`}
          />
        ))}
      </View>
    </View>
  );
}

export function CategoryBars({ rows }: { rows: { category: string; amount: number; share: number }[] }) {
  const max = Math.max(...rows.map((r) => r.amount), 1);
  return (
    <View style={{ gap: 10 }}>
      {rows.map((r) => (
        <View key={r.category} style={{ gap: 4 }} accessibilityLabel={`${r.category}: ${brl(r.amount)}`}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={{ color: c.text, fontSize: 14 }}>{r.category}</Text>
            <Text style={{ color: c.text, fontSize: 14, fontWeight: '600', fontVariant: ['tabular-nums'] }}>
              {brl(r.amount)} <Text style={{ color: c.muted, fontWeight: '400' }}>· {Math.round(r.share * 100)}%</Text>
            </Text>
          </View>
          <View style={{ height: 8, borderRadius: 4, backgroundColor: c.track }}>
            <View style={{ height: 8, borderRadius: 4, backgroundColor: c.bar, width: `${(r.amount / max) * 100}%` }} />
          </View>
        </View>
      ))}
    </View>
  );
}
