// Szukanie nazwy profilu: tekst z kilku klatek nagrania albo ze zdjęcia, czytany w całości na telefonie.
import { frames, drawn } from './media.js';
let worker, idle;
const load = () => worker ||= (async () => {
  const { default: T } = await import('./vendor/ocr/tesseract.js'), at = f => new URL('vendor/ocr/' + f, document.baseURI).href;
  const w = await T.createWorker('eng', 1, { workerPath: at('worker.js'), corePath: at('core.js'), langPath: at('').replace(/\/$/, ''), workerBlobURL: false, cacheMethod: 'none', gzip: true });
  await w.setParameters({ tessedit_pageseg_mode: '11', user_defined_dpi: '200' }); return w; // 11: tekst rozrzucony po ekranie
})().catch(e => { worker = null; throw e; });
// Silnik zajmuje sporo pamięci, więc po chwili bez pracy go wyłączamy
const rest = () => { clearTimeout(idle); idle = setTimeout(() => { const w = worker; worker = null; w?.then(x => x.terminate()).catch(() => {}); }, 2e4); };

const plain = s => String(s).toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
// Ta sama nazwa mimo typowych pomyłek odczytu: 0 i o, 1, i oraz l, 5 i s
export const norm = s => plain(s).replace(/0/g, 'o').replace(/[1i]/g, 'l').replace(/5/g, 's');
function off(a, b) { // liczba różnic, najwyżej 2
  if (Math.abs(a.length - b.length) > 1) return 2; let i = 0; while (i < a.length && a[i] === b[i]) i++; if (i === a.length && i === b.length) return 0;
  return a.slice(i + 1) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i) || a.slice(i) === b.slice(i + 1) ? 1 : 2;
}
// Inny numer na końcu to inne konto: anna1990 i anna1991
const tail = s => plain(s).match(/\d*$/)[0];
export const sameName = (a, b) => { const x = tail(a), y = tail(b); a = norm(a); b = norm(b); return a.length > 2 && b.length > 2 && (a === b || a.length > 6 && b.length > 6 && x === y && off(a, b) < 2); };
// Napisy przeglądarek, telefonu i czatów, a nie nazwy osób
const UI = new Set('google chrome safari youtube facebook instagram snapchat whatsapp messenger telegram tiktok zapytaj nowa karta karty wszystkie napisz wiadomosc wiadomosci zostalo niewiele minut minuty doladuj teraz online offline live nazywo czat chat chats message messages type send wyslij szukaj search home start profil profile obserwuj obserwujesz follow following followers obserwujacych like likes lubie komentarz komentarze comment comments share udostepnij more wiecej menu ustawienia settings back wstecz next dalej close zamknij anuluj cancel accept akceptuj cookies video wideo foto photo photos zdjecia zdjecie film filmy camera kamera audio mute wycisz call calling polacz polaczenie rozlacz koniec end private prywatny public publiczny group grupa tokens tokenow token tip credits kredyty coins monety buy kup premium vip free darmowe login zaloguj zarejestruj register sign join dolacz wyjdz exit today dzis wczoraj yesterday yes tak nie the and you your for with this that are jest sie dla jak lub nowy nowe new czas time days hours godz min sek sec http https www com pokaz ukryj show hide view views wyswietlen ogladaj watch play pause stop delivered dostarczono read przeczytano typing pisze reply odpowiedz recording nagrywanie nagranie ekranu screen iphone ipad airpods wifi facetime icloud gmail paypal onlyfans discord signal skype omegle tinder badoo bumble twitch chaturbate stripchat livejasmin playstore appstore edytuj edit gotowe done open otworz pobierz download install zainstaluj hej hello czesc siema mam masz moze bardzo dobrze okej super wiadomos robisz dzisiaj'.split(' ').map(norm));
// Cyfry, podkreślnik, @ i wielka litera w środku zdradzają nazwę konta. Pojedyncza cyfra w środku słowa nie, bo „ó” czyta się jako 6
export const look = t => (/^@/.test(t) ? 2 : 0) + (/_|\p{L}\d+$|\d\d|\p{L}\.\p{L}/u.test(t) ? 1.5 : 0) + (/\p{Ll}\p{Lu}/u.test(t) ? .7 : 0) + (/^\p{Lu}/u.test(t) ? .3 : 0);
// Adres w rodzaju serwis.com/nazwa wskazuje konto wprost
const isLink = t => /^(https?:\/\/)?[\w-]+(\.[\w-]+)*\.[a-z]{2,4}\/[\w.@-]+\/?$/i.test(t);
const isUI = k => UI.has(k) || k.length > 5 && [...UI].some(u => u.length > 5 && off(u, k) < 2);
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
// Małe litery na nagraniu ekranu czytają się dużo lepiej po powiększeniu
function prepare(src) { const k = Math.min(2, 2200 / Math.max(src.width, src.height)), c = canvas(Math.round(src.width * k), Math.round(src.height * k)), x = c.getContext('2d'); x.drawImage(src, 0, 0, c.width, c.height); return c; }
// Biały napis na filmie: zostają same bardzo jasne, bezbarwne piksele, jako czarne litery na białym
function bright(c) {
  const o = canvas(c.width, c.height), x = o.getContext('2d', { willReadFrequently: true }); x.drawImage(c, 0, 0); const d = x.getImageData(0, 0, c.width, c.height), p = d.data;
  for (let i = 0; i < p.length; i += 4) { const lo = Math.min(p[i], p[i + 1], p[i + 2]), hi = Math.max(p[i], p[i + 1], p[i + 2]), v = lo > 205 && hi - lo < 30 ? 0 : 255; p[i] = p[i + 1] = p[i + 2] = v; }
  x.putImageData(d, 0, 0); return o;
}
async function read(src) {
  const w = await load(), c = prepare(src), R = [];
  for (const pic of [c, bright(c)]) for (const b of (await w.recognize(pic, {}, { text: false, blocks: true })).data.blocks || []) for (const p of b.paragraphs) for (const l of p.lines) R.push(l.words.map(x => ({ t: x.text, c: x.confidence, h: (x.bbox.y1 - x.bbox.y0) / c.height, y: x.bbox.y0 / c.height })));
  return R;
}
const clean = t => { t = t.replace(/^https?:\/\//, ''); if (/^[\w-]+(\.[\w-]+)*\.[a-z]{2,4}\//i.test(t)) t = t.split('/').filter(Boolean).pop(); return t.replace(/^[^\p{L}\d@]+|[^\p{L}\d_]+$/gu, ''); };
// Kandydaci na nazwę profilu, od najlepszego. known: nazwy, które apka już zna; found to pierwsza z nich widoczna na ekranie
export async function findNames(file, dur, photo, known, onProgress, signal, not = []) {
  clearTimeout(idle); const G = new Map(), hits = new Map(); let n = 0;
  const one = async src => {
    const L = await read(src), here = new Set(), seen = new Set(); n++;
    for (const l of L) {
      const W = l.map(w => ({ ...w, t: clean(w.t), link: isLink(w.t) })).filter(w => w.t);
      // Znane nazwy sprawdzamy też w parach słów, bo „Anna Maria” to dwa napisy
      W.forEach((w, i) => { for (const [t, c] of [[w.t, w.c], W[i + 1] && [w.t + W[i + 1].t, Math.min(w.c, W[i + 1].c)]].filter(Boolean)) if (c > 40) for (const k of known) if (sameName(k, t)) here.add(k); });
      for (const w of W) {
        const k = norm(w.t), letters = (w.t.match(/\p{L}/gu) || []).length; if (w.c < 55 || w.t.length < 3 || w.t.length > 32 || letters < 3 || isUI(k) || /\.(com|pl|net|org|tv|app|io)$/i.test(w.t) || seen.has(k) || not.some(x => sameName(x, w.t))) continue; seen.add(k);
        const g = G.get(k) || { t: w.t, n: 0, c: 0, look: 0, y: 1, l: 0 }; g.n++; g.y = Math.min(g.y, w.y); g.l = Math.max(g.l, look(w.t) + (w.link ? 2 : 0)); if (w.c > g.c) { g.c = w.c; g.t = w.t; }
        g.look = Math.max(g.look, g.l + Math.min(.6, w.h * 15)); G.set(k, g);
      }
    }
    for (const k of here) hits.set(k, (hits.get(k) || 0) + 1);
  };
  try {
    if (photo) await one(await drawn(file, 2200));
    else {
      const m = Math.round(Math.min(12, Math.max(4, dur / 30))), T = Array.from({ length: m }, (_, k) => dur * (k + .5) / m);
      for await (const f of frames(file, T, 2200, signal)) { await one(f.canvas); signal?.throwIfAborted?.(); onProgress?.(n / m); }
    }
  } finally { rest(); }
  const best = [...hits].sort((a, b) => b[1] - a[1])[0];
  const top = [...G.values()].map(g => ({ ...g, t: g.t.replace(/^@/, ''), s: g.look + 2 * g.n / n + g.c / 100 })).sort((a, b) => b.s - a.s).slice(0, 16), two = x => Math.round(x * 100) / 100;
  // stats: l wygląd nazwy konta, p część klatek, na których ją widać, y wysokość na ekranie, c pewność odczytu
  return { found: best?.[0] || null, names: top.slice(0, 6).map(g => g.t), stats: Object.fromEntries(top.map(g => [g.t, { l: two(g.l), p: two(g.n / n), y: two(g.y), c: Math.round(g.c) }])) };
}
