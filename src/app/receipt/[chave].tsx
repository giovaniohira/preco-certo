import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { Alert, Platform, Pressable, Text, View } from 'react-native';

import { removeReceipt, useReceipts } from '@/lib/data/receipts';
import { normalizeProduct } from '@/lib/normalize';
import { brl, c, dateBR, titleCase } from '@/theme';
import { Button, Card, Muted, s, Screen } from '@/ui/kit';

export default function ReceiptScreen() {
  const { chave, status } = useLocalSearchParams<{ chave: string; status?: 'nova' | 'repetida' }>();
  const receipt = useReceipts().find((r) => r.chave === chave);

  if (!receipt) {
    return (
      <Screen>
        <Muted>Nota não encontrada.</Muted>
      </Screen>
    );
  }

  const { store } = receipt;
  const confirmDelete = () => {
    const go = () => {
      removeReceipt(receipt.chave);
      router.back();
    };
    if (Platform.OS === 'web') go();
    else Alert.alert('Apagar nota?', 'Ela sai do seu histórico.', [{ text: 'Cancelar', style: 'cancel' }, { text: 'Apagar', style: 'destructive', onPress: go }]);
  };

  return (
    <Screen>
      {status && (
        <View style={[s.row, { backgroundColor: c.primarySoft, padding: 12, borderRadius: 12 }]}>
          <Ionicons name={status === 'nova' ? 'checkmark-circle' : 'information-circle'} size={20} color={c.primary} />
          <Text style={{ color: c.primary, fontWeight: '600' }}>{status === 'nova' ? 'Nota salva!' : 'Essa nota já estava salva.'}</Text>
        </View>
      )}

      <Card>
        <Text style={{ color: c.text, fontSize: 18, fontWeight: '800' }}>{titleCase(store.name)}</Text>
        <Muted>
          {titleCase([store.street, store.number].filter(Boolean).join(', '))} · {titleCase(store.neighborhood)}, {titleCase(store.city)}/{store.uf}
        </Muted>
        <Muted>
          {dateBR(receipt.issuedAt)} às {receipt.issuedAt.slice(11, 16)} · NFC-e {receipt.number} série {receipt.series}
        </Muted>
      </Card>

      <Card style={{ gap: 0 }}>
        {receipt.items.map((it, i) => {
          const p = normalizeProduct(it.description, it.unit);
          return (
            <Pressable
              key={it.line}
              onPress={() => router.push({ pathname: '/product/[key]', params: { key: p.key } })}
              style={{ paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: c.line, gap: 2 }}
              accessibilityRole="button">
              <View style={s.row}>
                <Text style={{ flex: 1, color: c.text, fontWeight: '600' }}>{p.name}</Text>
                <Text style={s.num}>{brl(it.total)}</Text>
              </View>
              <Muted>
                {it.description} · {String(it.quantity).replace('.', ',')} {it.unit.toLowerCase()} × {brl(it.unitPrice)} · {p.category}
              </Muted>
            </Pressable>
          );
        })}
      </Card>

      <Card>
        {receipt.discount > 0 && (
          <>
            <Row label="Subtotal" value={brl(receipt.grossTotal)} />
            <Row label="Descontos" value={`− ${brl(receipt.discount)}`} />
          </>
        )}
        <Row label="Total pago" value={brl(receipt.total)} bold />
        {receipt.payments.map((p, i) => (
          <Row key={i} label={p.method} value={brl(p.amount)} />
        ))}
      </Card>

      <Button label="Apagar nota" icon="trash-outline" kind="ghost" onPress={confirmDelete} />
    </Screen>
  );
}

function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <View style={[s.row, { justifyContent: 'space-between' }]}>
      <Text style={{ color: bold ? c.text : c.muted, fontWeight: bold ? '800' : '400', fontSize: bold ? 16 : 14 }}>{label}</Text>
      <Text style={[s.num, bold && { fontSize: 16, fontWeight: '800' }]}>{value}</Text>
    </View>
  );
}
