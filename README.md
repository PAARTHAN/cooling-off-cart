# Cooling-Off Cart: Real Deal Meter

Built for Codex Community Night Dublin (27 Nov 2026). Theme: Black Friday. Track: **The Better Buy**.

**Who it helps:** shoppers who want to know whether a Black Friday discount is real, and who tend to overspend during sales.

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
4. **Impulse check.** Before adding anything that is not a deal, has no price history, or would push the cart over budget, the shop stops and asks why you want it: planned, the discount caught your eye, fear of it selling out, or mood. It shows the honest numbers, reflects your answer back, and offers "Leave it and keep €X". Impulse adds are tagged in the cart, the cooling-off screen asks how you are feeling and suggests what to drop first, and a running "kept by pausing" total rewards walking away.
5. **Simulated checkout.** Shows a confirmation with the total. No payment is processed.

The cart, budget, timer and any CSV you load are kept in `localStorage`, so they survive a refresh. Nothing leaves the browser: there is no backend, no tracking and no API key.

## Setup

Needs Node 20 or newer (only for the tests and the local server; the app itself has no dependencies and no build step).

```bash
npm test     # 36 unit tests with node:test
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

The app starts with `data/prices.csv`, which holds **fictional sample prices** for 9 products. Use "Load your own price history (CSV)" to replace it with your own file, or "Add an item by hand" to type in a single price. The app never scrapes shop sites.

## Demo steps (3 minutes)

1. Open the shop. Each product card shows a verdict badge, the change against last month, and a 90-day price line. Tap the **Not a deal** filter: the headphones are €149 today but were €129 a month ago.
2. Open the cart (top right). The budget is €200. Tick **Demo speed**, then close the cart.
3. Add the **Winter jacket** (€85, a real deal that fits the budget): it goes straight in and the header shows "€115.00 left of €200.00".
4. Add the **Wireless headphones**: the **impulse check** appears with the real numbers. Choose "The discount caught my eye", read the reply, then **Leave it and keep €149.00**. The "kept by pausing" total appears.
5. Add the **Espresso machine**, choose "I'm bored, stressed or treating myself", then **Add it anyway**: the cart opens, the bar turns red, and checkout locks with a 10-second countdown. The item is tagged "Impulse add" and the timer asks how you are feeling. Tap a mood.
6. **Refresh the page** while it counts down: cart, budget, timer and the kept total are all still there.
7. When the timer ends the warning goes away and checkout unlocks. Remove the espresso machine instead and the bar goes back under budget.
8. Press **Check out**: a simulated order confirmation with the total.
9. Optional: scroll to "Check a price yourself" to add an item by hand or load your own CSV.

## Project layout

```
index.html         shop page and cart drawer
styles.css         mobile-first styles
src/verdict.js     verdict rules (pure, tested)
src/timer.js       cooling-off timer state machine (pure, tested)
src/csv.js         CSV parser and price-history summary (pure, tested)
src/budget.js      cart total and budget maths (pure, tested)
src/impulse.js     impulse check rules and wording (pure, tested)
src/storage.js     localStorage wrapper
src/app.js         DOM wiring (product grid, filters, cart, checkout)
data/prices.csv    sample price history
tests/             node:test unit tests
```

## Licence

MIT
