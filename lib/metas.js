// Sorts coins into metas. Broad subjects are listed here by hand, everything else comes from the copy detector in group.js.
import { group, norm, fakeCap, isSelfMade, wash, RUDE } from "./group.js";
const W = s => new RegExp(`(?:^|[^\\p{L}\\p{N}])(?:${s})(?=$|[^\\p{L}\\p{N}])`, "iu");
const SUBJECTS = [
  ["2027", W("2027|new ?years?(?: eve)?|nye")],
  ["Perps", W("\\w*perps?|leverage|liquidat\\w+")],
  ["Blood", W("blood\\w*")],
  ["Quantum", W("quant(?:um)\\w*|qubits?|shor|q ?day|post ?quantum")],
  ["Robots", W("robot\\w*|humanoid|optimus|android")],
  ["AI", W("a\\.?i|\\w+gpt|gpt\\w*|claude\\w*|anthrop\\w*|openai|chatgpt|grok\\w*|gemini|nemotron|llm|agi|agents?|agentic|deepseek|neural")],
  ["Privacy", W("zec|zcash|privacy|private|anon\\w*|dark ?pool|shielded|monero")],
  ["Bitcoin", W("bitcoin\\w*|btc|satoshi|runes?|ordinals?")],
  ["Stocks", W("stocks?|nasdaq|wall ?street|spy|sp500|tesla|tsla|nvidia|nvda|shares?")],
  ["Trump", W("trump\\w*|maga|melania|barron|potus")],
  ["Elon", W("elon|musk|spacex|starship|dogefather")],
  ["Chinese memes", /\p{Script=Han}/u],
  ["Dogs", W("dogs?|doge\\w*|\\w*inu|shib\\w*|\\w*wif|pup\\w*|wuf|woof|corgi|poodle|husky|retriever")],
  ["Cats", W("cats?|kitt\\w+|meow|\\w+cat|popcat|neko")],
  ["Frogs", W("pepe\\w*|frogs?|toads?")],
  ["Mining", W("mine|miners?|mining|hashrate")]
];
const LISTABLE = c => c.name && c.mcap >= 8e3 && c.holders >= 80 && c.v24h >= 5e3 && !c.selfMade;
export const slug = s => norm(s).replace(/ /g, "-");
const sum = (a, f) => a.reduce((n, c) => n + (f(c) || 0), 0);
function near(a, b) { // one letter apart, for words of five letters or more
  if (a === b) return true; if (a.length < 5 || b.length < 5 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i);
}
const common = l => { const n = new Map(); l.forEach(x => n.set(x, (n.get(x) || 0) + 1)); return [...n].sort((a, b) => b[1] - a[1])[0]?.[0] || ""; };

// wide: older coins that only join the broad subjects, never the copy groups.
export function findMetas(coins, now = Date.now(), wide = []) {
  const all = [...coins, ...wide].map(c => fakeCap(c, now) ? { ...c, mcap: 0 } : isSelfMade(c, now) ? { ...c, selfMade: true } : c).filter(c => !wash(c) && !RUDE.test(`${c.name} ${c.sym}`));
  const buckets = new Map(), home = new Map();
  const put = (label, c) => { if (home.has(c.mint)) return; let b = buckets.get(label); if (!b) buckets.set(label, b = []); b.push(c); home.set(c.mint, label); };
  for (const c of all) { const s = SUBJECTS.find(([, re]) => re.test(c.name) || re.test(c.sym)); if (s) put(s[0], c); }
  const names = [], by = new Map(all.map(c => [c.mint, c]));
  for (const t of group(coins, now)) {
    const free = t.coins.filter(c => !home.has(c.mint)); if (free.length < t.coins.length / 2) continue;
    const sym = common(free.map(c => c.sym.toUpperCase())), label = t.label.length > 14 ? sym : t.label, words = norm(`${t.label} ${sym}`).split(" ").filter(w => w.length >= 5);
    const twin = names.find(n => n.words.some(a => words.some(b => near(a, b))));
    const to = twin?.label || label; if (!twin) names.push({ label, words });
    free.forEach(c => by.has(c.mint) && put(to, by.get(c.mint)));
  }
  return [...buckets].map(([label, list]) => {
    const seen = new Set(), coins = list.filter(LISTABLE).sort((a, b) => b.v24h - a.v24h).filter(c => !seen.has(c.mint) && seen.add(c.mint)).slice(0, 18);
    return { id: slug(label), label, count: list.length, v1h: sum(list, c => c.v1h), v24h: sum(list, c => c.v24h), new1h: list.filter(c => now - c.created < 36e5).length, coins };
  }).filter(m => m.id && m.coins.length >= 2 && m.v24h >= 5e4 && m.v1h >= 1500).sort((a, b) => b.v1h - a.v1h);
}
