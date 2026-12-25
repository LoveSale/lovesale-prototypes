// Completa o que o pdf.js usa e navegadores de celular mais antigos ainda não têm. Não troca nada que já exista.
const por = (alvo, nome, valor) => {
  if (alvo && !(nome in alvo)) Object.defineProperty(alvo, nome, { value: valor, writable: true, configurable: true });
};
por(Promise, 'withResolvers', function () {
  let resolve;
  let reject;
  const promise = new this((a, b) => { resolve = a; reject = b; });
  return { promise, resolve, reject };
});
por(Promise, 'try', function (fn, ...args) { return new this((ok) => ok(fn(...args))); });
por(Math, 'sumPrecise', (lista) => { let s = 0; for (const n of lista) s += n; return s; });
por(URL, 'parse', (url, base) => { try { return new URL(url, base); } catch { return null; } });
for (const M of [Map, WeakMap]) {
  por(M.prototype, 'getOrInsertComputed', function (chave, criar) {
    if (!this.has(chave)) this.set(chave, criar(chave));
    return this.get(chave);
  });
}
por(Uint8Array, 'fromBase64', (txt) => Uint8Array.from(atob(txt), (c) => c.charCodeAt(0)));
por(Uint8Array.prototype, 'toBase64', function () { return btoa(Array.from(this, (n) => String.fromCharCode(n)).join('')); });
por(Uint8Array.prototype, 'toHex', function () { return Array.from(this, (n) => n.toString(16).padStart(2, '0')).join(''); });
por(Response.prototype, 'bytes', async function () { return new Uint8Array(await this.arrayBuffer()); });
if (!globalThis.Iterator) globalThis.Iterator = { prototype: Object.getPrototypeOf(Object.getPrototypeOf([][Symbol.iterator]())) };
por(ReadableStream.prototype, Symbol.asyncIterator, async function* () {
  const leitor = this.getReader();
  try {
    for (;;) {
      const { done, value } = await leitor.read();
      if (done) return;
      yield value;
    }
  } finally { leitor.releaseLock(); }
});
por(AbortSignal, 'any', (sinais) => {
  const c = new AbortController();
  for (const s of sinais) {
    if (s.aborted) { c.abort(s.reason); break; }
    s.addEventListener('abort', () => c.abort(s.reason), { once: true, signal: c.signal });
  }
  return c.signal;
});
