import { useEffect, useMemo, useState } from 'react';
import { Text, View } from 'react-native';

import { observationsFrom, rankStores, type PriceObservation } from '@/lib/analytics';
import { useReceipts } from '@/lib/data/receipts';
import { neighborhoodPrices, supabase } from '@/lib/data/supabase';
import { c, titleCase } from '@/theme';
import { Card, Chip, Empty, Muted, s, Screen } from '@/ui/kit';

interface Place {
  city: string;
  neighborhood: string;
}

const placeKey = (p: Place) => `${p.neighborhood}|${p.city}`.toUpperCase();

export default function StoresScreen() {
  const receipts = useReceipts();
  const places = useMemo(() => {
    const seen = new Map<string, Place & { count: number }>();
    for (const r of receipts) {
      const k = placeKey(r.store);
      seen.set(k, { city: r.store.city, neighborhood: r.store.neighborhood, count: (seen.get(k)?.count ?? 0) + 1 });
    }
    return [...seen.values()].sort((a, b) => b.count - a.count);
  }, [receipts]);
  const [picked, setPicked] = useState<string>();
  const place = places.find((p) => placeKey(p) === picked) ?? places[0];

  // Prices other people scanned in the same neighborhood (aggregated server-side).
  const [community, setCommunity] = useState<PriceObservation[]>([]);
  useEffect(() => {
    if (!place || !supabase) return;
    let alive = true;
    neighborhoodPrices(place.city, place.neighborhood)
      .then((rows) => alive && setCommunity(rows))
      .catch(() => alive && setCommunity([]));
    return () => {
      alive = false;
    };
  }, [place?.city, place?.neighborhood]); // eslint-disable-line react-hooks/exhaustive-deps

  const ranking = useMemo(
    () => (place ? rankStores([...observationsFrom(receipts), ...community], { city: place.city, neighborhood: place.neighborhood }) : []),
    [receipts, community, place],
  );

  return (
    <Screen>
      {places.length > 1 && (
        <View style={[s.row, { flexWrap: 'wrap' }]}>
          {places.slice(0, 6).map((p) => (
            <Chip key={placeKey(p)} label={titleCase(p.neighborhood)} active={place === p} onPress={() => setPicked(placeKey(p))} />
          ))}
        </View>
      )}

      {place && (
        <Muted>
          Mercados em {titleCase(place.neighborhood)}, {titleCase(place.city)} comparados nos produtos que vendem em comum (últimos 90 dias
          {supabase ? ', com preços de outras pessoas do bairro' : ''}).
        </Muted>
      )}

      {ranking.length < 2 ? (
        <Empty
          icon="storefront-outline"
          title="Poucos mercados para comparar"
          text="O ranking aparece quando há notas de pelo menos dois mercados do mesmo bairro com produtos em comum."
        />
      ) : (
        <Card>
          {ranking.map((r, i) => {
            const above = r.index - 1;
            return (
              <View key={r.storeCnpj}>
                {i > 0 && <View style={[s.divider, { marginVertical: 10 }]} />}
                <View style={s.row}>
                  <Text style={{ width: 26, fontSize: 18, fontWeight: '800', color: i === 0 ? c.primary : c.faint }}>{i + 1}º</Text>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={{ color: c.text, fontWeight: '700' }}>{titleCase(r.storeName)}</Text>
                    <Muted>
                      {r.products} produtos comparados · mais barato em {r.wins}
                    </Muted>
                    <View style={{ height: 6, borderRadius: 3, backgroundColor: c.track, marginTop: 4 }}>
                      <View style={{ height: 6, borderRadius: 3, backgroundColor: i === 0 ? c.bar : c.barSoft, width: `${(1 / r.index) * 100}%` }} />
                    </View>
                  </View>
                  <Text style={{ fontWeight: '700', color: above < 0.005 ? c.primary : c.text, fontVariant: ['tabular-nums'] }}>
                    {above < 0.005 ? 'mais barato' : `+${(above * 100).toFixed(1).replace('.', ',')}%`}
                  </Text>
                </View>
              </View>
            );
          })}
        </Card>
      )}
    </Screen>
  );
}
