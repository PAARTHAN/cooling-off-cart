// Sample buyer reviews for the demo products. These are fictional and labelled as such in the UI.
// feeling: "planned" | "impulse-glad" | "impulse-regret"

const R = (who, stars, feeling, text) => ({ who, stars, feeling, text });

export const SAMPLE_REVIEWS = {
  "Wireless noise-cancelling headphones": [
    R("Aoife, Cork", 3, "impulse-regret", "Bought them in the sale rush because the banner said 40% off. They are fine, but I already had a pair that works. Checked later and they were cheaper in September."),
    R("Tomás, Galway", 5, "planned", "Had these on my list for the commute since summer. Waited, compared prices, no regrets."),
    R("Priya, Dublin", 2, "impulse-regret", "Late-night scrolling purchase. Still in the box three weeks on."),
  ],
  "Smart watch": [
    R("Seán, Limerick", 4, "planned", "Replaced a broken one before a marathon block. Does the job."),
    R("Niamh, Dublin", 3, "impulse-regret", "The countdown timer on the shop got me. I wear it about twice a week."),
    R("Kasia, Cork", 5, "impulse-glad", "Not planned at all, but I use it every day for sleep tracking."),
  ],
  "5L air fryer": [
    R("Darragh, Sligo", 5, "planned", "We had talked about it for months. Used daily."),
    R("Emma, Dublin", 4, "impulse-glad", "Sale purchase I was unsure about. Turned out to be the most used thing in the kitchen."),
    R("Liam, Waterford", 2, "impulse-regret", "Everyone had one so I grabbed it on Black Friday. It lives in the press now."),
  ],
  "Robot vacuum": [
    R("Ciara, Kildare", 5, "planned", "Two dogs, wooden floors. Saved for it and bought at the lowest price I had seen."),
    R("Marek, Dublin", 4, "planned", "Researched for weeks. Good value at this price."),
    R("Sinéad, Galway", 3, "impulse-regret", "Felt like a bargain in the moment. My flat is 40 square metres, a brush would have done."),
  ],
  "Running shoes": [
    R("Conor, Dublin", 4, "planned", "Same model I always buy. Note the so-called sale price is just the normal price."),
    R("Fatima, Cork", 2, "impulse-regret", "Thought I was getting a deal because of the red SALE tag. Same price as last month. Felt a bit fooled."),
    R("Ruth, Meath", 3, "impulse-regret", "Bought to motivate myself to start running. Have run once."),
  ],
  "Espresso machine": [
    R("Paul, Dublin", 2, "impulse-regret", "Bad day at work, treated myself. It was €20 cheaper a month before. The coffee is good, the feeling was not."),
    R("Órla, Wexford", 5, "planned", "Worked out what I spend in cafés and budgeted for this. Paid for itself by February."),
    R("Jan, Cork", 3, "impulse-regret", "It takes up half the counter and I still buy takeaway coffee."),
  ],
  "Winter jacket": [
    R("Maeve, Donegal", 5, "planned", "Needed a proper coat and waited for the price to drop. Warm and dry."),
    R("Dev, Dublin", 5, "impulse-glad", "Unplanned, but my old jacket was done. Worn every day since."),
    R("Hannah, Kerry", 4, "planned", "Bought as a Christmas present, on the list since October."),
  ],
  "Bluetooth speaker": [
    R("Eoin, Louth", 4, "planned", "For the shed. Cheap and loud enough."),
    R("Zara, Dublin", 3, "impulse-regret", "Added it to get over the free delivery limit. Did not need it."),
    R("Brian, Mayo", 4, "impulse-glad", "Spur of the moment, but it comes on every holiday now."),
  ],
  "4K streaming stick": [
    R("Gráinne, Dublin", 3, "impulse-regret", "It was in the checkout suggestions. My TV already had the apps."),
    R("Alex, Cork", 4, "planned", "Old telly, new life. Exactly what I wanted."),
  ],
};

export const FEELINGS = {
  planned: { label: "Planned it", tone: "good" },
  "impulse-glad": { label: "Impulse buy, glad", tone: "warn" },
  "impulse-regret": { label: "Impulse buy, regrets it", tone: "bad" },
};

/** Counts and shares of how buyers felt, plus the average rating. */
export function reviewSummary(reviews) {
  const list = reviews || [];
  const n = list.length;
  const count = (f) => list.filter((r) => r.feeling === f).length;
  const planned = count("planned"), glad = count("impulse-glad"), regret = count("impulse-regret");
  return {
    n,
    planned, glad, regret,
    impulse: glad + regret,
    regretPct: n ? Math.round((regret / n) * 100) : 0,
    plannedPct: n ? Math.round((planned / n) * 100) : 0,
    gladPct: n ? Math.round((glad / n) * 100) : 0,
    avg: n ? Math.round((list.reduce((s, r) => s + r.stars, 0) / n) * 10) / 10 : 0,
  };
}
