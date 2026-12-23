/* Love Sale · Visitas · cargo derivado da conta logada ("Quem sou eu").
   Não há mais seletor "Ver como" nem ?perfil=: o módulo lê diretamente a
   sessão do portal (mesmas chaves de LS.contasDemo), independente da ordem em
   que os scripts carregam. Sem sessão, assume comprador. */
(() => {
  "use strict";

  const LS = window.LS;
  const TODOS = ["comprador", "corretor", "lider", "proprietario", "adm"];
  const ROTULO = {
    comprador: "Comprador", corretor: "Corretor", lider: "Líder",
    proprietario: "Proprietário", adm: "ADM"
  };

  const ler = chave => {
    try { return JSON.parse(localStorage.getItem(chave) || "null"); }
    catch (_) { return null; }
  };

  function sessao() {
    if (ler("ls-homepage-sessao-v2")) return { papel: "adm", nome: "Armando Ferrari Neto" };
    const crt = ler("ls-corretores-v1:sessao");
    if (crt?.reg) return { papel: "corretor", nome: crt.nome || crt.email || crt.reg };
    const lid = ler("ls-lideres-v1:sessao");
    if (lid?.reg) return { papel: "lider", nome: lid.nome || lid.email || lid.reg };
    const prop = ler("ls-proprietarios-v1:sessao");
    if (prop?.reg) return { papel: "proprietario", nome: prop.nome || prop.email || prop.reg };
    const cmp = ler("ls-compradores-v1:sessao");
    if (cmp?.id) return { papel: "comprador", nome: cmp.nome || cmp.email || cmp.id };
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
    return s?.nome || "Visitante Love Sale";
  }

  window.PerfilVisitas = { TODOS, ROTULO, atual, nome };
})();
