-- Preço Certo: receipts scanned from NFC-e QR codes.
-- Each user only sees their own receipts. Other people's purchases are only ever exposed as
-- per-store median prices through neighborhood_prices(), never as rows.

create table public.stores (
  cnpj text primary key check (cnpj ~ '^\d{14}$'),
  name text not null,
  street text not null default '',
  number text not null default '',
  neighborhood text not null default '',
  city text not null,
  uf char(2) not null,
  updated_at timestamptz not null default now()
);

create table public.receipts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  chave char(44) not null check (chave ~ '^\d{44}$'),
  uf char(2) not null,
  store_cnpj text not null references public.stores,
  issued_at timestamptz not null,
  gross_total numeric(12, 2) not null,
  discount numeric(12, 2) not null default 0,
  total numeric(12, 2) not null,
  created_at timestamptz not null default now(),
  unique (user_id, chave)
);

create table public.receipt_items (
  receipt_id uuid not null references public.receipts on delete cascade,
  line int not null,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  description text not null,
  code text not null default '',
  quantity numeric(12, 4) not null,
  unit text not null,
  unit_price numeric(12, 2) not null,
  total numeric(12, 2) not null,
  -- canonical product from src/lib/normalize (type|brand|size)
  product_key text not null,
  product_name text not null,
  category text not null,
  primary key (receipt_id, line)
);

create index receipts_user_issued on public.receipts (user_id, issued_at desc);
create index receipt_items_product on public.receipt_items (product_key);
create index stores_place on public.stores (lower(city), lower(neighborhood));

alter table public.stores enable row level security;
alter table public.receipts enable row level security;
alter table public.receipt_items enable row level security;

-- Stores are public business data (name/CNPJ/address printed on every receipt).
create policy "stores are readable" on public.stores for select to authenticated using (true);
create policy "stores are upserted by scanners" on public.stores for insert to authenticated with check (true);
create policy "stores are refreshed by scanners" on public.stores for update to authenticated using (true) with check (true);

create policy "own receipts" on public.receipts for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "own items" on public.receipt_items for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Median unit price per (store, product) in a city/neighborhood over the last N days, across all
-- users. Requires at least two distinct buyers per store+product so a single person's purchases
-- can't be read back.
create or replace function public.neighborhood_prices(p_city text, p_neighborhood text default null, p_days int default 90)
returns table (
  store_cnpj text,
  store_name text,
  neighborhood text,
  city text,
  product_key text,
  product_name text,
  median_price numeric,
  samples bigint,
  last_seen timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select s.cnpj, s.name, s.neighborhood, s.city, i.product_key, min(i.product_name),
         percentile_cont(0.5) within group (order by i.unit_price)::numeric(12, 2),
         count(*), max(r.issued_at)
  from public.receipt_items i
  join public.receipts r on r.id = i.receipt_id
  join public.stores s on s.cnpj = r.store_cnpj
  where lower(s.city) = lower(p_city)
    and (p_neighborhood is null or lower(s.neighborhood) = lower(p_neighborhood))
    and r.issued_at >= now() - make_interval(days => least(greatest(p_days, 1), 365))
  group by s.cnpj, s.name, s.neighborhood, s.city, i.product_key
  having count(distinct r.user_id) >= 2
$$;

revoke all on function public.neighborhood_prices(text, text, int) from public, anon;
grant execute on function public.neighborhood_prices(text, text, int) to authenticated;
