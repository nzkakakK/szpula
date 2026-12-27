// Dane: katalog i miniatury w IndexedDB, same nagrania jako pliki w OPFS. Nic nie wychodzi poza urządzenie.
let base;
const idb = () => base ||= new Promise((ok, no) => {
  const r = indexedDB.open('szpula', 1);
  r.onupgradeneeded = () => { r.result.createObjectStore('data'); r.result.createObjectStore('pics'); };
  r.onsuccess = () => ok(r.result); r.onerror = () => { base = null; no(r.error); };
});
const tx = async (store, mode, f) => { const d = await idb(); return new Promise((ok, no) => { const t = d.transaction(store, mode), r = f(t.objectStore(store)); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error); }); };
export const get = (k, s = 'data') => tx(s, 'readonly', o => o.get(k));
export const set = (k, v, s = 'data') => tx(s, 'readwrite', o => o.put(v, k));
export const del = (k, s = 'data') => tx(s, 'readwrite', o => o.delete(k));

const urls = new Map();
export async function picUrl(k) {
  if (!urls.has(k)) { const b = await get(k, 'pics'); if (!b) return null; urls.set(k, URL.createObjectURL(new Blob([b.bytes], { type: b.type }))); }
  return urls.get(k);
}
// Bajty zamiast obiektu Blob: Safari potrafi gubić obiekty Blob zapisane w IndexedDB
export async function putPic(k, blob) { dropUrl(k); await set(k, { bytes: await blob.arrayBuffer(), type: blob.type }, 'pics'); }
export async function delPic(k) { dropUrl(k); await del(k, 'pics'); }
const dropUrl = k => { if (urls.has(k)) { URL.revokeObjectURL(urls.get(k)); urls.delete(k); } };

let worker, n = 0; const wait = new Map();
function call(op, args, { transfer = [], onProgress, signal } = {}) {
  if (!worker) {
    worker = new Worker('file-worker.js');
    worker.onmessage = ({ data }) => {
      const w = wait.get(data.id); if (!w) return;
      if (data.progress != null) return w.onProgress?.(data.progress);
      wait.delete(data.id); data.error ? w.no(new DOMException(data.error.message, data.error.name)) : w.ok(data.ok);
    };
  }
  return new Promise((ok, no) => { const id = ++n; wait.set(id, { ok, no, onProgress }); worker.postMessage({ id, op, args }, transfer); signal?.addEventListener('abort', () => worker.postMessage({ stop: id })); });
}
export const copyFile = (name, file, o) => call('copy', { name, file }, o);
export const removeFile = name => call('remove', { name });
export const listFiles = () => call('list');
export async function sink(name) {
  await call('open', { name });
  // Kopia danych, bo koder może używać tego samego bufora dalej
  return new WritableStream({ write: c => { const data = c.data.slice(); return call('write', { name, data, position: c.position }, { transfer: [data.buffer] }); }, close: () => call('close', { name }), abort: () => call('remove', { name }) });
}
export const TYPES = { mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/quicktime', mkv: 'video/x-matroska', webm: 'video/webm', ts: 'video/mp2t', m4a: 'audio/mp4', mp3: 'audio/mpeg', wav: 'audio/wav', aac: 'audio/aac', flac: 'audio/flac', ogg: 'audio/ogg', opus: 'audio/ogg', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', heic: 'image/heic', heif: 'image/heif', avif: 'image/avif' };
export async function readFile(rec, name = rec.file) {
  const d = await (await navigator.storage.getDirectory()).getDirectoryHandle('nagrania'), f = await (await d.getFileHandle(rec.file)).getFile();
  return new File([f], name, { type: TYPES[rec.ext] || f.type || 'application/octet-stream', lastModified: rec.date });
}
// Odcisk pliku: rozpoznaje to samo nagranie wgrane drugi raz albo po odtworzeniu katalogu z kopii
export async function print(f) {
  const k = 1 << 16, b = await new Blob([f.slice(0, k), f.slice(Math.max(0, f.size - k))]).arrayBuffer(), h = new Uint8Array(await crypto.subtle.digest('SHA-256', b));
  return f.size.toString(36) + '-' + [...h.slice(0, 10)].map(x => x.toString(16).padStart(2, '0')).join('');
}
