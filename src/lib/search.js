// English words readers type, mapped to how the stories spell them in Hindi.
// Add a line here when a common search finds too little.
export const EN_TO_HI = {
  // Places
  faridabad: 'फरीदाबाद',
  haryana: 'हरियाणा',
  delhi: 'दिल्ली',
  dilli: 'दिल्ली',
  ncr: 'एनसीआर',
  gurugram: ['गुरुग्राम', 'गुड़गांव'],
  gurgaon: ['गुरुग्राम', 'गुड़गांव'],
  noida: 'नोएडा',
  ghaziabad: 'गाजियाबाद',
  ballabhgarh: 'बल्लभगढ़',
  ballabgarh: 'बल्लभगढ़',
  palwal: 'पलवल',
  nuh: 'नूंह',
  mewat: 'मेवात',
  sohna: 'सोहना',
  hodal: 'होडल',
  rewari: 'रेवाड़ी',
  rohtak: 'रोहतक',
  hisar: 'हिसार',
  karnal: 'करनाल',
  panipat: 'पानीपत',
  sonipat: 'सोनीपत',
  ambala: 'अंबाला',
  kurukshetra: 'कुरुक्षेत्र',
  jind: 'जींद',
  bhiwani: 'भिवानी',
  sirsa: 'सिरसा',
  yamunanagar: 'यमुनानगर',
  panchkula: 'पंचकूला',
  chandigarh: 'चंडीगढ़',
  punjab: 'पंजाब',
  rajasthan: 'राजस्थान',
  up: 'उत्तर प्रदेश',
  bihar: 'बिहार',
  mumbai: 'मुंबई',
  india: 'भारत',
  bharat: 'भारत',
  pakistan: 'पाकिस्तान',
  china: 'चीन',
  america: 'अमेरिका',
  usa: 'अमेरिका',
  // Sections
  cricket: 'क्रिकेट',
  national: 'राष्ट्रीय',
  international: ['अंतरराष्ट्रीय', 'अंतर्राष्ट्रीय'],
  entertainment: 'मनोरंजन',
  video: 'वीडियो',
  videos: 'वीडियो',
  manoranjan: 'मनोरंजन',
  rashtriya: 'राष्ट्रीय',
  antarrashtriya: 'अंतर्राष्ट्रीय',
  // People and parties
  modi: 'मोदी',
  saini: 'सैनी',
  khattar: 'खट्टर',
  rahul: 'राहुल',
  bjp: ['भाजपा', 'बीजेपी'],
  congress: 'कांग्रेस',
  // Common topics
  police: 'पुलिस',
  metro: 'मेट्रो',
  school: 'स्कूल',
  college: 'कॉलेज',
  hospital: 'अस्पताल',
  court: ['कोर्ट', 'अदालत'],
  election: 'चुनाव',
  weather: 'मौसम',
  rain: 'बारिश',
  cold: 'ठंड',
  fog: 'कोहरा',
  pollution: 'प्रदूषण',
  accident: ['हादसा', 'हादसे', 'दुर्घटना'],
  fire: 'आग',
  murder: 'हत्या',
  traffic: ['ट्रैफिक', 'जाम'],
  road: 'सड़क',
  water: 'पानी',
  electricity: 'बिजली',
  sector: 'सेक्टर',
  festival: 'महोत्सव',
  mela: 'मेला',
  farmer: 'किसान',
  farmers: 'किसान',
  exam: 'परीक्षा',
  result: 'परिणाम',
  job: 'नौकरी',
  jobs: 'नौकरी',
  film: 'फिल्म',
  movie: 'फिल्म',
  match: 'मैच',
  test: 'टेस्ट',
  t20: 'टी20',
  ipl: 'आईपीएल',
};

/**
 * Make different spellings of the same Hindi word compare equal:
 * nukta (ड़/ड), chandrabindu (ँ/ं) and half-letter nasals (ण्ड/ंड, न्त/ंत).
 */
export function normalizeText(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFC')
    .replace(/[‌‍]/g, '')
    .replace(/़/g, '')
    .replace(/ँ/g, 'ं')
    .replace(/[ङञणनम]्(?=[क-ह])/g, 'ं')
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')
    .trim();
}

function variantsFor(word) {
  const variants = new Set([normalizeText(word)]);
  const hindi = EN_TO_HI[word.toLowerCase()];
  (Array.isArray(hindi) ? hindi : hindi ? [hindi] : []).forEach((item) => variants.add(normalizeText(item)));
  return [...variants].filter(Boolean);
}

/** Each search word with the spellings it may appear as in a story. */
export function buildSearchTerms(query) {
  // Clean the query the same way as story text, so "#Delhi," or "DELHI!" work like "delhi".
  const words = normalizeText(query).split(' ').filter(Boolean);
  // "new delhi" and "uttar pradesh" read better as one place.
  const joined = [];
  for (let i = 0; i < words.length; i += 1) {
    const pair = `${words[i]} ${words[i + 1] || ''}`;
    if (pair === 'new delhi') { joined.push('delhi'); i += 1; continue; }
    if (pair === 'uttar pradesh') { joined.push('up'); i += 1; continue; }
    joined.push(words[i]);
  }
  return joined.map(variantsFor).filter((variants) => variants.length);
}

const LATIN = /^[a-z0-9 ]+$/;

/**
 * English words must match a whole word ("up" should not match "update");
 * Hindi words may carry endings ("दिल्ली" matches "दिल्लीवासियों").
 */
function matches(text, variant) {
  return LATIN.test(variant) ? ` ${text} `.includes(` ${variant} `) : text.includes(variant);
}

function tagList(tags) {
  const list = Array.isArray(tags) ? tags : String(tags || '').split(/[\s,#]+/);
  return list.map((tag) => normalizeText(tag).replace(/ /g, '')).filter(Boolean);
}

// Each story's text is cleaned once and reused for later searches.
const prepared = new WeakMap();
function preparedText(article) {
  let entry = prepared.get(article);
  if (!entry) {
    entry = {
      title: normalizeText(article.title),
      text: normalizeText([article.title, article.caption, article.content, article.category, article.author].filter(Boolean).join(' ')),
      tags: tagList(article.tags),
    };
    prepared.set(article, entry);
  }
  return entry;
}

/** Hashtags put on most stories (#faridabad, #latestnews…) say nothing about a story, so search skips them. */
function commonTags(articles) {
  const counts = new Map();
  for (const article of articles) {
    for (const tag of new Set(preparedText(article).tags)) counts.set(tag, (counts.get(tag) || 0) + 1);
  }
  const limit = Math.max(3, articles.length * 0.15);
  return new Set([...counts].filter(([, count]) => count > limit).map(([tag]) => tag));
}

function storyHas(entry, variants, skipTags) {
  return variants.some((variant) => matches(entry.text, variant)
    || entry.tags.some((tag) => !skipTags.has(tag) && tag === variant.replace(/ /g, '')));
}

/**
 * Stories that contain every search word (in any of its spellings), best matches first:
 * every word in the headline, then some in the headline, then the rest, newest first within each.
 */
export function searchArticles(articles, query) {
  const terms = buildSearchTerms(query);
  if (!terms.length) return [];

  const skipTags = commonTags(articles);
  const scored = [];
  for (const article of articles) {
    const entry = preparedText(article);
    if (!terms.every((variants) => storyHas(entry, variants, skipTags))) continue;
    const inTitle = terms.filter((variants) => variants.some((variant) => matches(entry.title, variant))).length;
    const score = inTitle === terms.length ? 2 : inTitle > 0 ? 1 : 0;
    scored.push({ article, score, time: Date.parse(article.created_at) || 0 });
  }
  scored.sort((a, b) => b.score - a.score || b.time - a.time);
  return scored.map((item) => item.article);
}
