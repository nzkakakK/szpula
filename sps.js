// Kadr zapisany w nagłówku H.264 i HEVC (SPS): zmiana ramki bez kodowania obrazu od nowa.
const bitsOf = b => { const r = []; for (const x of b) for (let i = 7; i >= 0; i--) r.push(x >> i & 1); return r; };
function reader(B) {
  const o = { at: 0, u: n => { let v = 0; while (n--) { if (o.at >= B.length) throw new Error('sps'); v = v * 2 + B[o.at++]; } return v; }, ue: () => { let z = 0; while (!o.u(1)) z++; return 2 ** z - 1 + o.u(z); }, se: () => { const v = o.ue(); return v & 1 ? (v + 1) / 2 : -v / 2; } };
  return o;
}
const ue = v => { const s = (v + 1).toString(2); return [...'0'.repeat(s.length - 1) + s].map(Number); };
// Bajty 3 wstawione po dwóch zerach należą do opakowania, nie do danych
const unwrap = n => n.filter((x, i) => !(x === 3 && i > 1 && !n[i - 1] && !n[i - 2]));
function wrap(b) { const r = []; let z = 0; for (const x of b) { if (z > 1 && x < 4) { r.push(3); z = 0; } r.push(x); z = x ? 0 : z + 1; } return r; }

function avc(r) {
  const profile = r.u(8); r.u(16); r.ue(); let chroma = 1;
  if ([100, 110, 122, 244, 44, 83, 86, 118, 128, 138, 139, 134, 135].includes(profile)) {
    chroma = r.ue(); if (chroma === 3) r.u(1); r.ue(); r.ue(); r.u(1);
    if (r.u(1)) for (let i = 0; i < (chroma === 3 ? 12 : 8); i++) if (r.u(1)) { let last = 8, next = 8; for (let j = 0; j < (i < 6 ? 16 : 64); j++) { if (next) next = (last + r.se() + 256) % 256; last = next || last; } }
  }
  r.ue(); const poc = r.ue(); if (poc === 0) r.ue(); else if (poc === 1) { r.u(1); r.se(); r.se(); for (let n = r.ue(); n > 0; n--) r.se(); }
  r.ue(); r.u(1); const w = 16 * (r.ue() + 1), rows = r.ue() + 1, frame = r.u(1); if (!frame) r.u(1); r.u(1);
  return { w, h: 16 * rows * (2 - frame), ux: chroma === 1 || chroma === 2 ? 2 : 1, uy: (chroma === 1 ? 2 : 1) * (2 - frame) };
}
function hevc(r) {
  r.u(4); const sub = r.u(3); r.u(1); r.u(88); r.u(8); const F = []; for (let i = 0; i < sub; i++) F.push([r.u(1), r.u(1)]); if (sub) for (let i = sub; i < 8; i++) r.u(2); for (const [p, l] of F) { if (p) r.u(88); if (l) r.u(8); }
  r.ue(); const chroma = r.ue(); if (chroma === 3) r.u(1); return { w: r.ue(), h: r.ue(), ux: chroma === 1 || chroma === 2 ? 2 : 1, uy: chroma === 1 ? 2 : 1 };
}
// box: ramka w pikselach widocznego obrazu, przed obrotem. size: rozmiar tego obrazu według kontenera
function patch(nal, head, parse, box, size) {
  const B = bitsOf(unwrap(nal.slice(head))), r = reader(B), s = parse(r), from = r.at, C = r.u(1) ? [r.ue(), r.ue(), r.ue(), r.ue()] : [0, 0, 0, 0], to = r.at;
  const W = s.w - (C[0] + C[1]) * s.ux, H = s.h - (C[2] + C[3]) * s.uy; if (W !== size.w || H !== size.h) throw new Error('sps');
  const N = [C[0] + box.x / s.ux, C[1] + (W - box.x - box.width) / s.ux, C[2] + box.y / s.uy, C[3] + (H - box.y - box.height) / s.uy]; if (!N.every(x => Number.isInteger(x) && x >= 0)) throw new Error('sps');
  const out = [...B.slice(0, from), 1, ...N.flatMap(ue), ...B.slice(to, B.lastIndexOf(1) + 1)]; while (out.length % 8) out.push(0);
  const b = []; for (let i = 0; i < out.length; i += 8) b.push(parseInt(out.slice(i, i + 8).join(''), 2)); return [...nal.slice(0, head), ...wrap(b)];
}
// Nowy opis kodeka (avcC albo hvcC) z mniejszym kadrem. Rzuca błąd, gdy tego zapisu nie umiemy zmienić
export function recrop(codec, desc, box, size) {
  const d = Array.from(ArrayBuffer.isView(desc) ? new Uint8Array(desc.buffer, desc.byteOffset, desc.byteLength) : new Uint8Array(desc)), out = []; let p, n = 0; if (d[0] !== 1) throw new Error('sps');
  const nals = (count, f) => { while (count--) { const len = d[p] << 8 | d[p + 1], x = f(d.slice(p + 2, p + 2 + len)); out.push(x.length >> 8, x.length & 255, ...x); p += 2 + len; } };
  if (codec === 'avc') { out.push(...d.slice(0, 6)); p = 6; nals(d[5] & 31, x => { n++; return patch(x, 1, avc, box, size); }); out.push(...d.slice(p)); }
  else if (codec === 'hevc') { out.push(...d.slice(0, 23)); p = 23; for (let k = d[22]; k > 0; k--) { const sps = (d[p] & 63) === 33, count = d[p + 1] << 8 | d[p + 2]; out.push(...d.slice(p, p + 3)); p += 3; nals(count, x => { if (!sps) return x; n++; return patch(x, 2, hevc, box, size); }); } out.push(...d.slice(p)); }
  if (!n) throw new Error('sps'); return Uint8Array.from(out);
}
