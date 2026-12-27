// Zapis dużych plików w pamięci aplikacji (OPFS). Safari pozwala na to tylko w osobnym wątku.
const dir = () => navigator.storage.getDirectory().then(d => d.getDirectoryHandle('nagrania', { create: true }));
const open = new Map(), stopped = new Set();
const ops = {
  async copy({ name, file }, id) {
    const d = await dir(), h = await (await d.getFileHandle(name, { create: true })).createSyncAccessHandle();
    try {
      h.truncate(0);
      const step = 4 << 20;
      for (let p = 0; p < file.size; p += step) {
        if (stopped.delete(id)) throw new DOMException('stop', 'AbortError');
        put(h, new Uint8Array(await file.slice(p, p + step).arrayBuffer()), p);
        postMessage({ id, progress: Math.min(1, (p + step) / file.size) });
      }
      h.flush(); h.close();
    } catch (e) { h.close(); await d.removeEntry(name).catch(() => {}); throw e; }
  },
  async open({ name }) { const h = await (await (await dir()).getFileHandle(name, { create: true })).createSyncAccessHandle(); h.truncate(0); open.set(name, h); },
  async write({ name, data, position }) { put(open.get(name), data, position); },
  async close({ name }) { const h = open.get(name); h.flush(); h.close(); open.delete(name); },
  async remove({ name }) { open.get(name)?.close(); open.delete(name); await (await dir()).removeEntry(name).catch(e => { if (e.name !== 'NotFoundError') throw e; }); },
  async list() { const r = []; for await (const k of (await dir()).keys()) r.push(k); return r; },
};
function put(h, data, at) { if (h.write(data, { at }) !== data.byteLength) throw new DOMException('Brak miejsca', 'QuotaExceededError'); }
onmessage = async ({ data: { id, op, args, stop } }) => {
  if (stop) return stopped.add(stop);
  try { postMessage({ id, ok: await ops[op](args || {}, id) ?? null }); } catch (e) { postMessage({ id, error: { name: e.name, message: e.message } }); }
};
