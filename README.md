# Cooling-Off Cart: the impulse-proof shop

Built for Codex Community Night Dublin (27 Nov 2026). Theme: Black Friday. Track: **The Better Buy**.

Black Friday shops are designed to rush you: countdown clocks, red sale tags, "only 2 left". Cooling-Off Cart is a shop designed to do the opposite. You make a plan before you browse, and anything that is off your list, over your budget or bought on a mood gets a pause, the honest numbers and a few minutes to think. An honest price check on every product (is the "deal" actually cheaper than last month?) backs that up.

**Who it helps:** shoppers who overspend on impulse during sales and regret it afterwards.

## What it does

1. **Real Deal verdicts.** For each product the app compares the Black Friday price with the price 30 days ago and the 90-day low.

   | Verdict | Rule |
   | --- | --- |
   | Real deal | BF price is at or below the 90-day low |
   | Good deal | BF price is below the price 30 days ago |
   | Not a deal | BF price is the same as or higher than the price 30 days ago |
   | No price history: check it yourself. | There is no earlier price to compare with |

2. **Budget meter.** Set a budget and see the cart total, how much is left and the amount over, with a green / amber / red progress bar.
3. **Cooling-off timer.** When the cart goes over budget a 10-minute countdown starts and checkout is locked until it ends. A demo-speed switch shortens it to 10 seconds. When the timer finishes the over-budget warning goes away and checkout unlocks. Dropping back under budget resets it.
4. **A plan before you shop.** On first visit the shop asks what the budget is for (the occasion), how much it is, and what you actually want to buy. Products on your list are marked, and anything off the list gets an impulse check.
5. **Impulse check.** Before adding anything that is off your list, not a deal, has no price history, or would push the cart over budget, the shop stops and asks why you want it: planned, the discount caught your eye, fear of it selling out, or mood. It shows the honest numbers, reflects your answer back, and offers "Leave it and keep €X".
6. **Think-again lock.** If you add an impulse item anyway, checkout locks for 5 minutes (10 seconds at demo speed) with "Think again before you spend". The lock screen asks how you are feeling and points at the impulse items as the first thing to drop. A running "kept by pausing" total rewards walking away.
7. **Product pages.** Tap a product for its price chart, the lowest price on record with the date and the retail occasion it fell in (for example "the end-of-summer clearance"), and how buyers felt afterwards: planned, impulse and glad, or impulse and regret, with reviews. The reviews are fictional samples and are labelled as such.
8. **Hours of work.** Tell the plan your take-home pay per hour and every price also reads as working time ("19 h 56 min of your work"), on cards, product pages, the impulse check and the cart total.
9. **Regret forecast.** The impulse check quotes what happened to earlier impulse buyers of the same product ("2 of 2 buyers who bought this on impulse say they regret it").
10. **Sale-pressure labels.** Cards flag how many pressure tactics a product's sale uses, and the product page decodes each one: countdown clocks, low-stock warnings, crowd pressure, inflated was-prices, spend-more nudges. The per-product tactics are fictional sample data.
11. **Simulated checkout with a recap.** Shows a confirmation with the total, then planned spend against impulse spend, money kept by pausing, the cost in hours of work and how you said you felt. No payment is processed.

The cart, budget, timer and any CSV you load are kept in `localStorage`, so they survive a refresh. Nothing leaves the browser: there is no backend, no tracking and no API key.

## Demo film

`demo.html` is a 2-minute self-playing film: a 30-second three.js story (Adam buys in the sale, regrets it, and his friend Sam recommends the app) followed by a 90-second guided walkthrough that drives the real shop. The music and sound effects are synthesised in code and the narration is a generated voice (Kokoro, an open text-to-speech model), so there are no licensed samples or real people's recordings. Open it from the "Watch the 2-minute demo" button in the shop. It uses its own storage, so it never touches your cart. A recording of it is in `media/demo.mp4`. three.js (MIT) is vendored in `vendor/`.

## Setup

Needs Node 20 or newer (only for the tests and the local server; the app itself has no dependencies and no build step).

```bash
npm test     # 47 unit tests with node:test
npm start    # serves the app on http://localhost:5173
```

Any static server works too, for example `python3 -m http.server 5173`. Opening `index.html` straight from disk will not work because browsers block ES modules and `fetch` on `file://`.

### Deploy

It is a plain static site. Either:

- **GitHub Pages:** Settings, Pages, "Deploy from a branch", `main`, `/ (root)`.
- **Vercel:** import the repo, framework preset "Other", no build command, output directory `.`.

## Data format

Price history is a CSV with a header row and one row per price point:

```csv
product,date,price
Winter jacket,2026-09-28,120
Winter jacket,2026-10-26,120
Winter jacket,2026-11-16,110
Winter jacket,2026-11-27,85
```

- `product`: name (quote it if it contains a comma)
- `date`: `YYYY-MM-DD`, the day that price was seen
- `price`: number, a currency symbol is ignored

How the three numbers are derived (Black Friday is 2026-11-27, see `BLACK_FRIDAY` in `src/csv.js`):

- **BF price:** the row dated Black Friday (or the latest row before it).
- **Price 30 days ago:** the latest row on or before 28 Oct 2026.
- **90-day low:** the lowest price in the 90 days before Black Friday, not counting Black Friday itself.

The app starts with `data/prices.csv`, which holds **fictional sample prices** for 9 products. Use "Price data: use your own CSV" at the bottom of the page to replace it with your own file. The app never scrapes shop sites.

## Demo steps (3 minutes)

1. Open the shop. The plan screen appears: pick **Christmas gifts**, keep the €200 budget, tick **Winter jacket** and **Bluetooth speaker**, press **Start shopping**.
2. Point at the cards: verdict badges, change against last month, a 90-day price line, and "On your list" on the two planned items.
3. Tap the **Espresso machine**. The product page shows it would cost 19 h 56 min of work, decodes three pressure tactics, shows it is "Not a deal", that the lowest price was €249 on 22 Sep during the end-of-summer clearance, and that 2 of 3 buyers bought it on impulse and regret it. Close it.
4. Open the cart, tick **Demo speed**, close the cart.
5. Add the **Winter jacket**: on the list, a real deal, within budget, so it goes straight in.
6. Add the **5L air fryer**: the impulse check says it is not on your Christmas list. Choose "The discount caught my eye", then **Add it anyway**. Checkout locks with "Think again before you spend" and a countdown. Tap a mood.
7. **Refresh the page** mid-countdown: plan, cart, budget and lock are all still there.
8. Add the **Wireless headphones**: over budget and not a deal. Choose a reason, then **Leave it and keep €149.00**. The "kept by pausing" total appears.
9. When the lock ends, press **Check out**: a simulated order confirmation with a recap of planned against impulse spend, money kept, hours of work and your mood.

The original over-budget rule still applies: if the cart total goes over the budget, a 10-minute cooling-off countdown locks checkout.

## Project layout

```
index.html         shop page and cart drawer
styles.css         mobile-first styles
src/verdict.js     verdict rules (pure, tested)
src/timer.js       cooling-off timer state machine (pure, tested)
src/csv.js         CSV parser and price-history summary (pure, tested)
src/budget.js      cart total and budget maths (pure, tested)
src/impulse.js     impulse check rules, wish list matching and wording (pure, tested)
src/history.js     lowest price and retail occasion for a date (pure, tested)
src/pressure.js    sale-pressure tactics and sample data (tested)
src/reviews.js     fictional sample reviews and the buyer-feelings summary (tested)
src/storage.js     localStorage wrapper
src/app.js         DOM wiring (product grid, filters, cart, checkout)
data/prices.csv    sample price history
tests/             node:test unit tests
```

## Licence

MIT
