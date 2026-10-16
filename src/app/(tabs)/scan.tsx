import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { router, useIsFocused } from 'expo-router';
import { useRef, useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, Text, TextInput, View } from 'react-native';

import { addReceipt, findReceipt } from '@/lib/data/receipts';
import { fetchReceipt } from '@/lib/nfce';
import { c, radius } from '@/theme';
import { Button, Card, Muted, s, Screen } from '@/ui/kit';

type Status = { kind: 'idle' } | { kind: 'loading' } | { kind: 'error'; message: string };

export default function ScanScreen() {
  const [permission, requestPermission] = useCameraPermissions();
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  const [manual, setManual] = useState('');
  const busy = useRef(false);
  const focused = useIsFocused();

  async function handle(text: string) {
    if (busy.current) return;
    busy.current = true;
    setStatus({ kind: 'loading' });
    try {
      const { receipt } = await fetchReceipt(text);
      const isNew = !findReceipt(receipt.chave) && addReceipt(receipt);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setStatus({ kind: 'idle' });
      setManual('');
      router.push({ pathname: '/receipt/[chave]', params: { chave: receipt.chave, status: isNew ? 'nova' : 'repetida' } });
    } catch (e) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      setStatus({ kind: 'error', message: (e as Error).message });
    } finally {
      // short cooldown so the same QR still in front of the camera isn't read again immediately
      setTimeout(() => (busy.current = false), 1500);
    }
  }

  const scanning = focused && status.kind === 'idle' && permission?.granted;

  return (
    <Screen>
      <View style={st.viewfinder}>
        {permission?.granted ? (
          <CameraView
            style={StyleSheet.absoluteFill}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            onBarcodeScanned={scanning ? (r) => handle(r.data) : undefined}
            active={focused}
          />
        ) : (
          <View style={st.center}>
            <Ionicons name="camera-outline" size={36} color={c.faint} />
            <Muted style={{ textAlign: 'center' }}>Precisamos da câmera para ler o QR code da nota.</Muted>
            {permission && <Button label="Permitir câmera" onPress={requestPermission} />}
          </View>
        )}
        {permission?.granted && <View style={st.frame} pointerEvents="none" />}
        {status.kind === 'loading' && (
          <View style={[StyleSheet.absoluteFill, st.center, { backgroundColor: 'rgba(0,0,0,0.55)' }]}>
            <ActivityIndicator color="#fff" size="large" />
            <Text style={{ color: '#fff', fontWeight: '600' }}>Consultando a SEFAZ…</Text>
          </View>
        )}
      </View>

      {status.kind === 'error' && (
        <Card style={{ backgroundColor: c.upSoft }}>
          <View style={s.row}>
            <Ionicons name="alert-circle" size={20} color={c.up} />
            <Text style={{ color: c.text, flex: 1 }}>{status.message}</Text>
          </View>
          <Button label="Tentar de novo" kind="ghost" onPress={() => setStatus({ kind: 'idle' })} />
        </Card>
      )}

      <Card>
        <Text style={{ color: c.text, fontWeight: '700' }}>Aponte para o QR code no rodapé da nota</Text>
        <Muted>
          Lemos a consulta pública da SEFAZ (SP e PR) e salvamos itens, preços, mercado e data. Nenhum dado pessoal é
          enviado: o QR só contém a chave da nota.
        </Muted>
      </Card>

      <Card>
        <Text style={{ color: c.text, fontWeight: '700' }}>Ou cole o link da nota</Text>
        <TextInput
          value={manual}
          onChangeText={setManual}
          placeholder="https://www.nfce.fazenda.sp.gov.br/…?p=3526…"
          placeholderTextColor={c.faint}
          autoCapitalize="none"
          autoCorrect={false}
          style={st.input}
          onSubmitEditing={() => manual && handle(manual)}
        />
        <Button label="Buscar nota" icon="search" onPress={() => manual && handle(manual)} />
        {Platform.OS === 'web' && (
          <Muted>No navegador a SEFAZ bloqueia a consulta (CORS). Use o app no celular (Expo Go) para ler notas.</Muted>
        )}
      </Card>
    </Screen>
  );
}

const st = StyleSheet.create({
  viewfinder: { height: 320, borderRadius: radius.card, overflow: 'hidden', backgroundColor: c.track },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, padding: 20 },
  frame: { position: 'absolute', top: 50, bottom: 50, left: '18%', right: '18%', borderWidth: 3, borderColor: 'rgba(255,255,255,0.9)', borderRadius: 16 },
  input: { borderWidth: 1, borderColor: c.line, borderRadius: radius.sm, padding: 12, color: c.text, fontSize: 14, backgroundColor: c.bg },
});
