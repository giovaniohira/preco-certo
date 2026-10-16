import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { observationsFrom, priceAlerts } from '@/lib/analytics';
import { useReceipts } from '@/lib/data/receipts';
import { brl, c, dateBR, pct, titleCase } from '@/theme';
import { Card, Chip, Empty, Muted, s, Screen } from '@/ui/kit';

const THRESHOLDS = [0.05, 0.1, 0.2];

export default function AlertsScreen() {
  const receipts = useReceipts();
  const [threshold, setThreshold] = useState(0.1);
  const alerts = useMemo(() => priceAlerts(observationsFrom(receipts), { threshold }), [receipts, threshold]);

  return (
    <Screen>
      <View style={[s.row, { flexWrap: 'wrap' }]}>
        <Muted>Avisar quando subir</Muted>
        {THRESHOLDS.map((t) => (
          <Chip key={t} label={`${Math.round(t * 100)}%+`} active={t === threshold} onPress={() => setThreshold(t)} />
        ))}
      </View>

      {alerts.length === 0 ? (
        <Empty
          icon="checkmark-circle-outline"
          title="Nenhum aumento acima disso"
          text="Comparamos o preço da sua última compra de cada produto com a mediana do que você pagou nos 6 meses anteriores."
        />
      ) : (
        alerts.map((a) => (
          <Pressable key={a.productKey} onPress={() => router.push({ pathname: '/product/[key]', params: { key: a.productKey } })} accessibilityRole="button">
            <Card>
              <View style={s.row}>
                <View style={{ backgroundColor: c.upSoft, borderRadius: 10, padding: 8 }}>
                  <Ionicons name="trending-up" size={18} color={c.up} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: c.text, fontWeight: '700' }} numberOfLines={2}>{a.productName}</Text>
                  <Muted>{titleCase(a.storeName)} · {dateBR(a.date)}</Muted>
                </View>
                <Text style={{ color: c.up, fontWeight: '800', fontSize: 16 }}>{pct(a.change)}</Text>
              </View>
              <Muted>
                Pagou <Text style={s.num}>{brl(a.now)}</Text>; antes costumava pagar <Text style={s.num}>{brl(a.before)}</Text> (mediana de {a.samples} {a.samples === 1 ? 'compra' : 'compras'}).
              </Muted>
            </Card>
          </Pressable>
        ))
      )}
    </Screen>
  );
}
