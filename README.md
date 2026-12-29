<h1 align="center">Preço Certo</h1>

<p align="center">Scan the QR code on a Brazilian grocery receipt and see where your money goes.</p>

<p align="center">
<a href="https://github.com/giovaniohira/preco-certo/actions/workflows/ci.yml"><img src="https://github.com/giovaniohira/preco-certo/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
<a href="LICENSE"><img src="https://img.shields.io/github/license/giovaniohira/preco-certo" alt="License"></a>
</p>

<p align="center"><img src="docs/overview.png" width="100%" alt="Four screens: spending by month and category, a parsed receipt, a price alert and the store ranking"></p>

Every supermarket receipt in Brazil (NFC-e) has a QR code that opens a public tax office page with all the items and prices. Almost nobody opens it. This app reads that page and answers practical questions: how much you spent this month, whether coffee went up, and which store nearby is cheaper for what you buy.

The app is in Portuguese. It is built with Expo, React Native and, optionally, Supabase.

## Features

- **Receipt scanning** with the camera or a pasted link. The access key is validated, and the app only contacts the official tax office host for that state.
- **Parsers for São Paulo and Paraná.** They read the store, items, discounts, payments and date. If the page layout changes, the parser fails with an error instead of saving bad data.
- **Product names that make sense.** `LEITE INT PIRAC 1L` becomes *Leite integral Piracanjuba 1L*, so the same product matches across stores that write it differently. Items fall into 13 categories.
- **Spending** by month and category, with discounts spread over the items so the total matches what you paid.
- **Price alerts** when the latest price is 5%, 10% or 20% above the median of your previous six months.
- **Store ranking** based on products sold in at least two stores.
- **Offline first.** Everything works on the device. Supabase is optional.

<p align="center"><img src="docs/demo.gif" width="260" alt="Short demo of the app"></p>

## Run it

```bash
npm install
npx expo start    # scan the terminal QR code with Expo Go
```

No setup is needed. On the spending screen, "Ver com dados de exemplo" loads six months of made-up purchases, so you can try it before your first receipt.

<details>
<summary><b>Add Supabase (optional)</b></summary>

1. Create a project, turn on **Anonymous sign-ins** and run `supabase/migrations/20261016000000_init.sql`, or `supabase db push`.
2. Copy `.env.example` to `.env` and set `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_KEY` (the publishable key).

With it, the ranking also uses prices scanned by other people in the neighborhood. Row-level security lets each person read only their own receipts. Other people's prices come only as medians, and only when at least two people reported the same product in the same store.

</details>

## Architecture

```
camera ─► parseQr ─► tax office page (fetched on the device) ─► SP/PR parser ─► Receipt
                                                                                  │
                       AsyncStorage (offline) ◄────────────────────────────────────┤
                       Supabase (optional)    ◄────────────────────────────────────┘
```

| Folder | What is inside |
|---|---|
| `src/lib/nfce/` | QR parsing, the shared receipt parser and one small file per state |
| `src/lib/normalize/` | Dictionary of abbreviations, brands and categories, and the normalizer |
| `src/lib/analytics/` | Spending, alerts and store ranking, as pure functions |
| `src/lib/data/` | Local storage, Supabase sync and sample data |
| `src/app/` | Screens (Expo Router) |
| `supabase/migrations/` | Schema, row-level security and the aggregate price function |

The tax office pages don't send CORS headers, so scanning doesn't work in the browser version. The rest does.

## Tests

```bash
npm test             # no network
npm run test:live    # optional: reads real receipts from the SP and PR sites
npm run typecheck && npm run lint
```

The parsers are tested against 8 real pages saved from the two tax offices, including error pages and a 71-item receipt. The receipts have no identified buyer, and the cashier's name was removed.

## Limits

- Only São Paulo and Paraná work today. Other states use the same national layout with small differences, so adding one means writing a small parser and saving real pages to test it.
- Products the dictionary doesn't know go to "Outros" with a readable name.

---

[MIT](LICENSE). Data comes from the public NFC-e pages of the SP and PR tax offices. This project is not affiliated with the government.
