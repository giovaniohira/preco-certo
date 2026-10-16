import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { categoryBreakdown, spendingByMonth } from '@/lib/analytics';
import { clearDemo, hasDemo, loadDemo, useReceipts } from '@/lib/data/receipts';
import { brl, c, dateBR, monthLong, pct, titleCase } from '@/theme';
import { CategoryBars, MonthlyBars } from '@/ui/charts';
import { Button, Card, Empty, Muted, s, Screen, Title } from '@/ui/kit';

export default function SpendingScreen() {
  const receipts = useReceipts();
  const months = useMemo(() => spendingByMonth(receipts).slice(-6), [receipts]);
  const [picked, setPicked] = useState<string>();
  const selected = months.find((m) => m.month === picked) ?? months[months.length - 1];

  if (!selected) {
    return (
      <Screen>
        <Empty icon="receipt-outline" title="Nenhuma nota ainda" text="Escaneie o QR code de uma nota fiscal (NFC-e) de mercado de SP ou PR para ver seus gastos por categoria.">
          <View style={{ gap: 8, alignSelf: 'stretch', marginTop: 6 }}>
            <Button label="Escanear nota" icon="qr-code-outline" onPress={() => router.navigate('/scan')} />
            <Button label="Ver com dados de exemplo" kind="ghost" onPress={loadDemo} />
          </View>
        </Empty>
      </Screen>
    );
  }

  const idx = months.indexOf(selected);
  const prev = months[idx - 1];
  const change = prev ? (selected.total - prev.total) / prev.total : null;
  const monthReceipts = receipts.filter((r) => r.issuedAt.startsWith(selected.month));

  return (
    <Screen>
      {hasDemo(receipts) && (
        <Pressable onPress={clearDemo} style={[s.row, { backgroundColor: c.primarySoft, padding: 10, borderRadius: 10 }]} accessibilityRole="button">
          <Ionicons name="flask-outline" size={16} color={c.primary} />
          <Text style={{ color: c.primary, flex: 1, fontSize: 13 }}>Mostrando dados de exemplo. Toque para remover.</Text>
        </Pressable>
      )}

      <Card>
        <Muted>Gasto em {monthLong(selected.month)}</Muted>
        <Text style={s.big}>{brl(selected.total)}</Text>
        {change !== null && (
          <Muted>
            <Text style={{ color: change > 0 ? c.up : c.primary, fontWeight: '700' }}>{pct(change)}</Text> vs {monthLong(prev!.month)}
          </Muted>
        )}
        <View style={{ marginTop: 8 }}>
          <MonthlyBars months={months} selected={selected.month} onSelect={setPicked} />
        </View>
      </Card>

      <Card>
        <Title>Por categoria</Title>
        <CategoryBars rows={categoryBreakdown(selected)} />
      </Card>

      <Card>
        <Title right={<Muted>{monthReceipts.length} notas</Muted>}>Notas do mês</Title>
        {monthReceipts.map((r, i) => (
          <View key={r.chave}>
            {i > 0 && <View style={s.divider} />}
            <Pressable onPress={() => router.push(`/receipt/${r.chave}`)} style={[s.row, { paddingVertical: 10 }]} accessibilityRole="button">
              <View style={{ flex: 1 }}>
                <Text style={{ color: c.text, fontWeight: '600' }} numberOfLines={1}>{titleCase(r.store.name)}</Text>
                <Muted>{dateBR(r.issuedAt)} · {r.items.length} itens</Muted>
              </View>
              <Text style={s.num}>{brl(r.total)}</Text>
              <Ionicons name="chevron-forward" size={16} color={c.faint} />
            </Pressable>
          </View>
        ))}
      </Card>
    </Screen>
  );
}
