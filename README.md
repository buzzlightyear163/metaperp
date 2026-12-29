# METAPERP

Long or short the meta itself. Every trending theme on Solana is one live index you can trade on paper.

- `lib/collect.js` reads young and trending Solana coins from Jupiter and DexScreener every minute
- `lib/metas.js` sorts them into metas: broad subjects plus groups found by shared names
- `lib/index.js` is the index maths: a basket weighted by 24-hour volume, 40% cap (60% for two coins), reset hourly
- `lib/refresh.js` runs one round, lists and delists metas, and keeps 24 hours of five-minute candles
- `api/markets.js` serves the board, and the candles of one meta with `?id=`
- `app.js` is the terminal and the paper account, which is saved in the visitor's browser
- `scene.js` is the hero, the scroll scenes and the phone

Contract address and X link are set in `config.js`. Run the tests with `npm test`.

Paper trading only. Not financial advice.
