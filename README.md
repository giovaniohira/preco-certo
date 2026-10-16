# Preço Certo

[![CI](https://github.com/giovaniohira/preco-certo/actions/workflows/ci.yml/badge.svg)](https://github.com/giovaniohira/preco-certo/actions/workflows/ci.yml)

App de celular (Expo + React Native + Supabase) que lê o **QR code da nota fiscal de supermercado (NFC-e)**, consulta a página pública da SEFAZ e transforma a nota em dados: itens, preços, mercado e data. Com isso mostra quanto você gasta por categoria, avisa quando um produto ficou mais caro e ranqueia os mercados do bairro pelos preços.

<p align="center"><img src="docs/demo.gif" width="300" alt="demo"></p>

## Por quê

Toda nota de mercado no Brasil já traz um QR code que aponta para a consulta pública da SEFAZ, com todos os itens e preços. Só que essa informação fica presa em uma página HTML que ninguém abre. O Preço Certo lê essa página e responde perguntas práticas: quanto foi de mercado este mês, o café subiu quanto e qual mercado do bairro é mais barato para o que eu compro.

## Funcionalidades

- **Leitura do QR da NFC-e** com a câmera (ou colando o link). A chave de acesso é validada (44 dígitos, dígito verificador mod 11), o estado sai da própria chave e o app só busca no host oficial da SEFAZ.
- **Parsers de SP e PR** para a página de consulta (DANFE NFC-e). Os dois estados usam o mesmo layout nacional com diferenças de markup e de erro, então há um núcleo comum (`danfe.ts`) e um "dialeto" por estado. Extrai loja (CNPJ, endereço, bairro, cidade), itens (código, quantidade, unidade, valor unitário e total), descontos, formas de pagamento e data de emissão. Páginas de erro da SEFAZ ("Hash QR Code inválido") viram mensagens claras, e uma mudança de layout falha alto em vez de salvar lixo.
- **Normalização de produtos:** `LEITE INT PIRAC 1L` vira *Leite integral Piracanjuba 1L*, chave `leite-integral|piracanjuba|1000ml`. O normalizador expande abreviações de PDV (`REFRIG`, `BEB LAC`, `CR LEITE`, `PAP HIG`…), reconhece marcas mesmo no meio do nome (`LEITE PARMALAT INTEG.1L`), extrai tamanho (`1,05kg`, `2 LT`, `1K`, `C30` em ovos) e classifica em 13 categorias. A mesma chave junta o mesmo produto escrito de jeitos diferentes por mercados diferentes.
- **Gastos por categoria:** gráfico por mês (toque para escolher o mês) e barras por categoria. O desconto da nota é distribuído entre os itens para a soma bater com o que foi pago.
- **Alerta de aumento:** compara o preço da última compra de cada produto com a mediana do que você pagou nos 6 meses anteriores (limite de 5%, 10% ou 20%).
- **Ranking de mercados do bairro:** para cada produto vendido em pelo menos dois mercados, divide a mediana de cada mercado pela mais barata; o índice do mercado é a média dessas razões. Com Supabase, entram também os preços que outras pessoas escanearam no bairro, só como medianas agregadas.
- **Histórico por produto:** todos os preços pagos, mínimo, máximo e onde estava mais barato.
- **Offline primeiro:** tudo funciona só no aparelho. O Supabase é opcional.

| Gastos | Nota | Alertas | Mercados |
|---|---|---|---|
| ![gastos](docs/gastos.png) | ![nota](docs/nota.png) | ![alertas](docs/alertas.png) | ![mercados](docs/mercados.png) |

## Arquitetura

```
câmera (expo-camera) ─► parseQr ─► fetch da SEFAZ-SP/PR (no aparelho) ─► parser SP/PR ─► Receipt
                                                                              │
                         AsyncStorage (offline) ◄──────────────────────────────┤
                         Supabase (opcional): stores, receipts, receipt_items ◄┘
                                                │
             neighborhood_prices() ─► medianas por mercado+produto (≥ 2 pessoas) ─► ranking
```

| Pasta | O que tem |
|---|---|
| `src/lib/nfce/qr.ts` | Leitura do QR: chave de acesso, dígito verificador, UF, host oficial e URL de consulta |
| `src/lib/nfce/danfe.ts` | Extração comum da página DANFE NFC-e (loja, itens, totais, pagamentos, emissão) |
| `src/lib/nfce/sp.ts`, `pr.ts` | Dialetos de SP e PR: seletor dos itens e detecção de erro de cada portal |
| `src/lib/normalize/` | Dicionário (abreviações, tipos de produto, marcas, categorias) e o normalizador |
| `src/lib/analytics/` | Gastos por mês/categoria, alertas de aumento e ranking de mercados (funções puras) |
| `src/lib/data/` | Persistência local, sincronização com Supabase e dados de exemplo |
| `src/app/` | Telas (Expo Router): Gastos, Escanear, Alertas, Mercados, Nota e Produto |
| `supabase/migrations/` | Schema com RLS e a função agregada `neighborhood_prices` |
| `tests/fixtures/` | Páginas reais da SEFAZ-SP e SEFAZ-PR usadas nos testes |

A consulta à SEFAZ é feita no próprio aparelho: as páginas não mandam cabeçalho CORS, então no navegador (Expo web) a leitura de notas não funciona; o resto do app funciona e foi de onde saíram as imagens acima.

## Rodando

```bash
npm install
npx expo start          # abra no Expo Go (Android/iOS) pelo QR do terminal
```

Sem configuração nenhuma o app guarda tudo no aparelho. No Gastos, "Ver com dados de exemplo" carrega seis meses de compras fictícias em quatro mercados inventados de um bairro, para ver os gráficos, o alerta e o ranking antes da primeira nota.

### Com Supabase (opcional)

1. Crie um projeto, ative **Anonymous sign-ins** (Authentication → Providers) e rode `supabase/migrations/20261016000000_init.sql` (ou `supabase db push`).
2. `cp .env.example .env` e preencha `EXPO_PUBLIC_SUPABASE_URL` e `EXPO_PUBLIC_SUPABASE_KEY` (chave publicável).

Cada pessoa só lê as próprias notas (RLS). Os preços dos outros só aparecem pela função `neighborhood_prices`, que devolve medianas por mercado e produto e exige pelo menos duas pessoas diferentes por par, para que ninguém consiga ler as compras de uma pessoa específica.

## Testes

```bash
npm test             # 45 testes, sem rede
npm run test:live    # opcional: consulta notas reais na SEFAZ-SP e SEFAZ-PR
npm run typecheck && npm run lint
```

Os parsers são testados contra **8 páginas reais** salvas da SEFAZ-SP (4 notas de supermercado, incluindo uma de 71 itens com dois cartões, e a página de erro de hash inválido) e da SEFAZ-PR (3 notas e a página de QR inválido). Todas são de consumidor não identificado; o viewstate do ASP.NET e o nome do operador de caixa foram removidos. A normalização tem casos para abreviações, marcas no meio, tamanhos e a garantia de que **todos os 130+ itens reais das fixtures** caem em alguma categoria. Os analytics têm testes de gastos com desconto, alertas (limite, janela e itens repetidos na mesma nota) e ranking.

O CI roda tipos, lint, testes, o bundle Android com Hermes (o mesmo que o Expo Go carrega) e o `expo-doctor` a cada push.

## Limitações e próximos passos

- Por enquanto só SP e PR. Outros estados usam o mesmo layout nacional com variações; adicionar um é escrever um dialeto e salvar fixtures reais.
- O dicionário de produtos cobre o que aparece nas notas reais testadas e nos itens mais comuns de mercado; o que ele não reconhece vai para "Outros" com um nome legível.
- Publicação na Play Store, domínio e cobrança não fazem parte deste repositório.

---

Os dados vêm da consulta pública de NFC-e das Secretarias da Fazenda de SP e PR. Este projeto não tem vínculo com o governo.
