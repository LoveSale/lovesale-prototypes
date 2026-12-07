const { put, get } = require("@vercel/blob");

const PATHNAME = "testes_armando.json";
const ID_VALIDO = /^t-[a-z0-9]+$/i;

async function lerTestes() {
  const resultado = await get(PATHNAME, { access: "private", useCache: false });
  if (!resultado || !resultado.stream) return [];
  const texto = await new Response(resultado.stream).text();
  try {
    return JSON.parse(texto);
  } catch {
    return [];
  }
}

async function salvarTestes(testes) {
  await put(PATHNAME, JSON.stringify(testes), {
    access: "private",
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: "application/json",
  });
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method === "GET") {
    const testes = await lerTestes();
    res.status(200).json({ testes: testes.filter((t) => !t.apagado && (t.linha_1 || "").trim()) });
    return;
  }

  if (req.method === "POST") {
    const teste = req.body || {};
    if (!teste.id || !ID_VALIDO.test(teste.id)) {
      res.status(400).json({ erro: "id invalido" });
      return;
    }
    const testes = await lerTestes();
    const existente = testes.find((t) => t.id === teste.id);
    if (existente && (existente.ts || 0) > (teste.ts || 0)) {
      res.status(200).json({ ok: true, teste: existente });
      return;
    }
    const salvo = {
      ...teste,
      linha_1: String(teste.linha_1 || "").slice(0, 140),
      tela: String(teste.tela || "").slice(0, 120),
    };
    const indice = testes.findIndex((t) => t.id === teste.id);
    if (indice >= 0) testes[indice] = salvo;
    else testes.push(salvo);
    await salvarTestes(testes);
    res.status(201).json({ ok: true, teste: salvo });
    return;
  }

  res.status(405).json({ erro: "metodo nao permitido" });
};
