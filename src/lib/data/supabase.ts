import 'react-native-url-polyfill/auto';

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';

import type { PriceObservation } from '../analytics';
import { normalizeProduct } from '../normalize';
import type { Receipt } from '../nfce/types';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_KEY;

/** null when the app runs without a backend (everything stays on the device). */
export const supabase: SupabaseClient | null =
  url && key
    ? createClient(url, key, {
        auth: {
          storage: Platform.OS === 'web' ? undefined : AsyncStorage,
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: false,
        },
      })
    : null;

/** Anonymous account: receipts sync without asking for e-mail/password. */
async function ensureSession(client: SupabaseClient) {
  const { data } = await client.auth.getSession();
  if (data.session) return data.session.user.id;
  const { data: signed, error } = await client.auth.signInAnonymously();
  if (error) throw error;
  return signed.user!.id;
}

export async function pushReceipt(receipt: Receipt): Promise<void> {
  if (!supabase) return;
  await ensureSession(supabase);
  const s = receipt.store;
  const stores = await supabase.from('stores').upsert({
    cnpj: s.cnpj, name: s.name, street: s.street, number: s.number, neighborhood: s.neighborhood, city: s.city, uf: s.uf,
    updated_at: new Date().toISOString(),
  });
  if (stores.error) throw stores.error;
  const { data, error } = await supabase
    .from('receipts')
    .upsert(
      {
        chave: receipt.chave, uf: receipt.uf, store_cnpj: s.cnpj, issued_at: receipt.issuedAt,
        gross_total: receipt.grossTotal, discount: receipt.discount, total: receipt.total,
      },
      { onConflict: 'user_id,chave' },
    )
    .select('id')
    .single();
  if (error) throw error;
  const items = receipt.items.map((it) => {
    const p = normalizeProduct(it.description, it.unit);
    return {
      receipt_id: data.id, line: it.line, description: it.description, code: it.code, quantity: it.quantity,
      unit: it.unit, unit_price: it.unitPrice, total: it.total, product_key: p.key, product_name: p.name, category: p.category,
    };
  });
  const res = await supabase.from('receipt_items').upsert(items);
  if (res.error) throw res.error;
}

export async function deleteRemoteReceipt(chave: string): Promise<void> {
  if (!supabase) return;
  await ensureSession(supabase);
  await supabase.from('receipts').delete().eq('chave', chave);
}

/** Aggregated prices from everyone who scanned receipts in that neighborhood. */
export async function neighborhoodPrices(city: string, neighborhood: string | null): Promise<PriceObservation[]> {
  if (!supabase) return [];
  await ensureSession(supabase);
  const { data, error } = await supabase.rpc('neighborhood_prices', { p_city: city, p_neighborhood: neighborhood });
  if (error) throw error;
  return (data as {
    store_cnpj: string; store_name: string; neighborhood: string; city: string; product_key: string;
    product_name: string; median_price: number; last_seen: string;
  }[]).map((row) => ({
    productKey: row.product_key,
    productName: row.product_name,
    storeCnpj: row.store_cnpj,
    storeName: row.store_name,
    neighborhood: row.neighborhood,
    city: row.city,
    date: row.last_seen,
    unitPrice: Number(row.median_price),
  }));
}
