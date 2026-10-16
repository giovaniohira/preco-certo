import { Stack, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { Text, View } from 'react-native';

import { median, observationsFrom } from '@/lib/analytics';
import { useReceipts } from '@/lib/data/receipts';
import { brl, c, dateBR, titleCase } from '@/theme';
import { Card, Muted, s, Screen } from '@/ui/kit';

/** Price history of one canonical product across all of the user's receipts. */
export default function ProductScreen() {
  const { key } = useLocalSearchParams<{ key: string }>();
  const receipts = useReceipts();
  const history = useMemo(
    () => observationsFrom(receipts).filter((o) => o.productKey === key).sort((a, b) => b.date.localeCompare(a.date)),
    [receipts, key],
  );
  if (history.length === 0) return <Screen><Muted>Sem compras desse produto.</Muted></Screen>;

  const prices = history.map((h) => h.unitPrice);
  const cheapest = history.reduce((a, b) => (b.unitPrice < a.unitPrice ? b : a));
  return (
    <Screen>
      <Stack.Screen options={{ title: history[0].productName }} />
      <Card>
        <Text style={{ color: c.text, fontSize: 18, fontWeight: '800' }}>{history[0].productName}</Text>
        <Muted>Chave canônica: {key}</Muted>
        <View style={[s.row, { justifyContent: 'space-between', marginTop: 6 }]}>
          <Stat label="Mediana" value={brl(median(prices))} />
          <Stat label="Mínimo" value={brl(Math.min(...prices))} />
          <Stat label="Máximo" value={brl(Math.max(...prices))} />
        </View>
        <Muted>Mais barato em {titleCase(cheapest.storeName)} ({dateBR(cheapest.date)}).</Muted>
      </Card>
      <Card style={{ gap: 0 }}>
        {history.map((h, i) => (
          <View key={`${h.date}${i}`} style={[s.row, { paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: c.line }]}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: c.text }}>{titleCase(h.storeName)}</Text>
              <Muted>{dateBR(h.date)}</Muted>
            </View>
            <Text style={s.num}>{brl(h.unitPrice)}</Text>
          </View>
        ))}
      </Card>
    </Screen>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View>
      <Muted>{label}</Muted>
      <Text style={[s.num, { fontSize: 16, fontWeight: '800' }]}>{value}</Text>
    </View>
  );
}
