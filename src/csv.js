// CSV price history: header row "product,date,price", dates as YYYY-MM-DD.

export const BLACK_FRIDAY = "2026-11-27";
const DAY = 86400000;
const toDay = (iso) => Date.parse(iso + "T00:00:00Z");

function splitLine(line) {
  const out = [];
  let cur = "", q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) {
      if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; }
      else if (c === '"') q = false;
      else cur += c;
    } else if (c === '"') q = true;
    else if (c === ",") { out.push(cur); cur = ""; }
    else cur += c;
  }
  out.push(cur);
  return out.map((s) => s.trim());
}

/** Parse CSV text into { rows: [{product,date,price}], errors: [string] }. Bad rows are skipped, not fatal. */
export function parseCsv(text) {
  const rows = [], errors = [];
  const lines = String(text || "").replace(/^﻿/, "").split(/\r?\n/).filter((l) => l.trim() !== "");
  if (!lines.length) return { rows, errors: ["File is empty"] };
  const header = splitLine(lines[0]).map((h) => h.toLowerCase());
  const pi = header.indexOf("product"), di = header.indexOf("date"), ri = header.indexOf("price");
  if (pi < 0 || di < 0 || ri < 0) return { rows, errors: ["Header must be: product,date,price"] };
  lines.slice(1).forEach((line, n) => {
    const c = splitLine(line);
    const product = c[pi], date = c[di];
    const price = Number(String(c[ri] ?? "").replace(/[€$£\s]/g, ""));
    if (!product) return errors.push(`Line ${n + 2}: missing product`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date || "") || Number.isNaN(toDay(date))) return errors.push(`Line ${n + 2}: date must be YYYY-MM-DD`);
    if (c[ri] === "" || c[ri] == null || !Number.isFinite(price) || price < 0) return errors.push(`Line ${n + 2}: bad price`);
    rows.push({ product, date, price });
  });
  return { rows, errors };
}

/**
 * Turn rows into one summary per product:
 *   bf      price on Black Friday (the latest row on or before bfDate, only if dated bfDate)
 *   price30 price in effect 30 days before (latest row on or before bfDate - 30 days)
 *   low90   lowest price in the 90 days before bfDate (bfDate itself excluded)
 * Missing values are null, which leads to the "No price history" verdict.
 */
export function summarise(rows, bfDate = BLACK_FRIDAY) {
  const bf = toDay(bfDate);
  const by = new Map();
  for (const r of rows) {
    if (!by.has(r.product)) by.set(r.product, []);
    by.get(r.product).push({ t: toDay(r.date), price: r.price });
  }
  const out = [];
  for (const [name, list] of by) {
    list.sort((a, b) => a.t - b.t);
    const upTo = list.filter((r) => r.t <= bf);
    const onDay = upTo.filter((r) => r.t === bf).pop();
    const bfPrice = onDay ? onDay.price : upTo.length ? upTo[upTo.length - 1].price : null;
    const before30 = list.filter((r) => r.t <= bf - 30 * DAY).pop();
    const window = list.filter((r) => r.t < bf && r.t >= bf - 90 * DAY);
    out.push({
      name,
      bf: bfPrice,
      price30: before30 ? before30.price : null,
      low90: window.length ? Math.min(...window.map((r) => r.price)) : null,
      points: list.length,
    });
  }
  return out.filter((p) => p.bf !== null);
}
