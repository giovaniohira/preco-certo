import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { c, lift, radius } from '@/theme';

type IconName = keyof typeof Ionicons.glyphMap;

export function Screen({ children }: { children: ReactNode }) {
  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={s.screen}>
      {children}
    </ScrollView>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.card, style]}>{children}</View>;
}

export function Title({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <View style={s.titleRow}>
      <Text style={s.title}>{children}</Text>
      {right}
    </View>
  );
}

export function Muted({ children, style }: { children: ReactNode; style?: object }) {
  return <Text style={[s.muted, style]}>{children}</Text>;
}

export function Chip({ label, active, onPress }: { label: string; active?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[s.chip, active && s.chipOn]} accessibilityRole="button" accessibilityState={{ selected: !!active }}>
      <Text style={[s.chipText, active && s.chipTextOn]}>{label}</Text>
    </Pressable>
  );
}

export function Button({ label, icon, onPress, kind = 'primary' }: { label: string; icon?: IconName; onPress: () => void; kind?: 'primary' | 'ghost' }) {
  const fg = kind === 'primary' ? c.white : c.primary;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [s.btn, kind === 'ghost' && s.btnGhost, pressed && { opacity: 0.8 }]} accessibilityRole="button">
      {icon && <Ionicons name={icon} size={18} color={fg} />}
      <Text style={[s.btnText, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

export function Empty({ icon, title, text, children }: { icon: IconName; title: string; text: string; children?: ReactNode }) {
  return (
    <Card style={{ alignItems: 'center', gap: 10, paddingVertical: 28 }}>
      <View style={s.emptyIcon}>
        <Ionicons name={icon} size={26} color={c.primary} />
      </View>
      <Text style={s.emptyTitle}>{title}</Text>
      <Muted style={{ textAlign: 'center' }}>{text}</Muted>
      {children}
    </Card>
  );
}

export const s = StyleSheet.create({
  screen: { padding: 16, gap: 14, paddingBottom: 40, maxWidth: 720, width: '100%', alignSelf: 'center' },
  card: { backgroundColor: c.card, borderRadius: radius.card, padding: 16, gap: 8, ...lift },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 17, fontWeight: '700', color: c.text },
  muted: { fontSize: 13, color: c.muted },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: radius.chip, backgroundColor: c.track },
  chipOn: { backgroundColor: c.primary },
  chipText: { fontSize: 13, color: c.muted, fontWeight: '600' },
  chipTextOn: { color: c.white },
  btn: { flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: c.primary, borderRadius: radius.sm, paddingVertical: 12, paddingHorizontal: 16 },
  btnGhost: { backgroundColor: c.primarySoft },
  btnText: { fontSize: 15, fontWeight: '700' },
  emptyIcon: { width: 52, height: 52, borderRadius: 26, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: c.text },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  big: { fontSize: 30, fontWeight: '800', color: c.text, fontVariant: ['tabular-nums'] },
  num: { fontVariant: ['tabular-nums'], color: c.text, fontWeight: '600' },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: c.line },
});
