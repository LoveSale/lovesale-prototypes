/* Love Sale · Visitas · cargo derivado da conta logada ("Quem sou eu").
   Não há mais seletor "Ver como" nem ?perfil=: o módulo lê diretamente a
   sessão do portal (mesmas chaves de LS.contasDemo), independente da ordem em
   que os scripts carregam. Sem sessão, assume comprador. */
(() => {
  "use strict";

  const LS = window.LS;
  const TODOS = ["comprador", "corretor", "lider", "proprietario", "vendedor", "adm"];
  const ROTULO = {
    comprador: "Comprador", corretor: "Corretor", lider: "Líder",
    proprietario: "Proprietário", vendedor: "Vendedor", adm: "ADM"
  };

  const ler = chave => {
    try { return JSON.parse(localStorage.getItem(chave) || "null"); }
    catch (_) { return null; }
  };

  // Nome nunca é e-mail: quando a sessão só tem o registro, busca o nome no cadastro.
  const nomeDoRegistro = (ns, reg) => {
    if (!ns || !reg) return "";
    const lista = ler(ns + ":cadastros") || [];
    const r = (Array.isArray(lista) ? lista : Object.values(lista)).find(x => x?.id === reg);
    const d = r?.d || r || {};
    return String(d.nome_completo || d.nome || d.nome_fantasia || d.razao_social || "").trim();
  };
  const nomeLimpo = (v, fallback = "Visitante Love Sale") =>
    typeof v === "string" && v.trim() && !v.includes("@") ? v.trim() : fallback;

  function sessao() {
    if (ler("ls-homepage-sessao-v2")) return { papel: "adm", nome: "Armando Ferrari Neto" };
    const crt = ler("ls-corretores-v1:sessao");
    if (crt?.reg) return { papel: "corretor", nome: nomeLimpo(crt.nome || nomeDoRegistro("ls-corretores-v1", crt.reg), crt.reg) };
    const lid = ler("ls-lideres-v1:sessao");
    if (lid?.reg) return { papel: "lider", nome: nomeLimpo(lid.nome || nomeDoRegistro("ls-lideres-v1", lid.reg), lid.reg) };
    const prop = ler("ls-proprietarios-v1:sessao");
    if (prop?.reg) return { papel: "proprietario", nome: nomeLimpo(prop.nome || nomeDoRegistro("ls-proprietarios-v1", prop.reg), prop.reg) };
    const cmp = ler("ls-compradores-v1:sessao");
    if (cmp?.id) return { papel: "comprador", nome: nomeLimpo(cmp.nome || nomeDoRegistro("ls-compradores-v1", cmp.id), cmp.id) };
    return null;
  }

  function atual() {
    const rota = LS.rota();
    // Rotas antigas de proprietário ainda abrem como proprietário.
    if (/^(proprietario|cancelamento)\//.test(rota) && !sessao()) return "proprietario";
    const s = sessao() || LS.contasDemo?.atual?.();
    if (s?.papel === "adm") return "adm";
    if (s?.papel === "corretores" || s?.papel === "corretor") return "corretor";
    if (s?.papel === "lideres" || s?.papel === "lider") return "lider";
    if (s?.papel === "proprietario" || s?.papel === "proprietarios") return "proprietario";
    return "comprador";
  }

  function nome() {
    const s = sessao() || LS.contasDemo?.atual?.() || LS.auth?.atual?.();
    return nomeLimpo(s?.nome);
  }

  window.PerfilVisitas = { TODOS, ROTULO, atual, nome, nomeLimpo };
})();
