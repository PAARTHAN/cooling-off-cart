// Price-history helpers for the product page: the lowest price and what was going on when it happened.

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const formatDate = (iso) => `${Number(iso.slice(8, 10))} ${MONTHS[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`;

/** Retail occasion around a date (YYYY-MM-DD). Calendar-based, so it works for any uploaded CSV. */
export function occasionFor(iso) {
  const m = Number(iso.slice(5, 7)), d = Number(iso.slice(8, 10)), md = m * 100 + d;
  const y = Number(iso.slice(0, 4));
  // Black Friday is the fourth Friday of November.
  const firstDow = new Date(Date.UTC(y, 10, 1)).getUTCDay();
  const bf = 1 + ((5 - firstDow + 7) % 7) + 21;
  if (m === 11 && d === bf) return "Black Friday";
  if (m === 11 && d > bf && d <= bf + 3) return "Cyber weekend";
  if (m === 11 && d === 11) return "Singles' Day";
  if (m === 11 && d < bf) return "the early Black Friday build-up";
  if (md >= 1226 || md <= 115) return "the January sales";
  if (md >= 1201 && md <= 1225) return "the Christmas run-up";
  if (md >= 205 && md <= 214) return "Valentine's week";
  if (md >= 815 && md <= 910) return "the back-to-school sales";
  if (md >= 911 && md <= 930) return "the end-of-summer clearance";
  if (md >= 1001 && md <= 1015) return "the October deal days";
  if (md >= 1024 && md <= 1031) return "Halloween week";
  if (md >= 615 && md <= 731) return "the summer sales";
  return "an ordinary week, with no sale on";
}

/** Lowest recorded price. Ties go to the earliest date, so we show when it first got that cheap. */
export function lowestPoint(history) {
  if (!history || !history.length) return null;
  const low = history.reduce((best, r) => (r.price < best.price || (r.price === best.price && r.date < best.date) ? r : best));
  return { price: low.price, date: low.date, occasion: occasionFor(low.date) };
}
