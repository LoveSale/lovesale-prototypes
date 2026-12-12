/* SHA-256 em JavaScript para contextos sem Web Crypto (FIPS 180-4). */
(() => {
  'use strict';

  const constantes = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ];

  const girar = (valor, bits) => (valor >>> bits) | (valor << (32 - bits));

  function sha256Fallback(bytes) {
    const tamanho = Math.ceil((bytes.length + 9) / 64) * 64;
    const bloco = new Uint8Array(tamanho);
    bloco.set(bytes);
    bloco[bytes.length] = 0x80;

    const dados = new DataView(bloco.buffer);
    const bits = bytes.length * 8;
    dados.setUint32(tamanho - 8, Math.floor(bits / 0x100000000));
    dados.setUint32(tamanho - 4, bits);

    const estado = new Uint32Array([
      0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
      0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
    ]);
    const palavras = new Uint32Array(64);

    for (let inicio = 0; inicio < tamanho; inicio += 64) {
      for (let i = 0; i < 16; i++) {
        palavras[i] = dados.getUint32(inicio + 4 * i);
      }
      for (let i = 16; i < 64; i++) {
        const x = palavras[i - 15];
        const y = palavras[i - 2];
        const sigma0 = girar(x, 7) ^ girar(x, 18) ^ (x >>> 3);
        const sigma1 = girar(y, 17) ^ girar(y, 19) ^ (y >>> 10);
        palavras[i] = palavras[i - 16] + sigma0 + palavras[i - 7] + sigma1;
      }

      let [a, b, c, d, e, f, g, h] = estado;
      for (let i = 0; i < 64; i++) {
        const soma1 = girar(e, 6) ^ girar(e, 11) ^ girar(e, 25);
        const escolha = (e & f) ^ (~e & g);
        const temporario1 = (h + soma1 + escolha + constantes[i] + palavras[i]) >>> 0;
        const soma0 = girar(a, 2) ^ girar(a, 13) ^ girar(a, 22);
        const maioria = (a & b) ^ (a & c) ^ (b & c);
        h = g;
        g = f;
        f = e;
        e = (d + temporario1) >>> 0;
        d = c;
        c = b;
        b = a;
        a = (temporario1 + soma0 + maioria) >>> 0;
      }

      const resultado = [a, b, c, d, e, f, g, h];
      resultado.forEach((valor, i) => {
        estado[i] += valor;
      });
    }

    return Array.from(estado, valor => valor.toString(16).padStart(8, '0')).join('');
  }

  // Texto em bytes UTF-8, com ou sem TextEncoder (o jsdom dos testes não tem).
  function utf8(texto) {
    if (typeof TextEncoder === 'function') return new TextEncoder().encode(texto);
    const partes = encodeURIComponent(texto).match(/%[0-9A-F]{2}|[^%]/g) || [];
    return Uint8Array.from(partes, parte => (parte.length === 3 ? parseInt(parte.slice(1), 16) : parte.charCodeAt(0)));
  }

  // Versão síncrona: usada para conferir o token da sessão a cada renderização.
  window.LS.sha256Sync = texto => sha256Fallback(utf8(texto));

  window.LS.sha256 = async texto => {
    const bytes = utf8(texto);
    if (globalThis.crypto?.subtle) {
      const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
      return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
    }
    return sha256Fallback(bytes);
  };
})();
