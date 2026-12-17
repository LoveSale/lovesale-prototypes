/* Love Sale · Visitas · cargo de teste.
   O cargo inicial vem da entrada (site/ADM/V06/URL). O seletor do topo permite
   trocar para testar cada página com cada cargo; a escolha fica no localStorage
   e NUNCA sobrescreve a URL (?perfil=/?via=) — ao recarregar, a URL manda. */
(() => {
  "use strict";

  const LS = window.LS;
  const esc = LS.esc;
  const CHAVE = "ls-visitas-v1:perfil-teste";
  const TODOS = ["comprador", "corretor", "lider", "proprietario", "adm"];
  const ROTULO = {
    comprador: "Comprador", corretor: "Corretor", lider: "Líder",
    proprietario: "Proprietário", adm: "ADM"
  };

  function inferido() {
    const rota = LS.rota();
    if (/^(proprietario|recusa)\//.test(rota)) return "proprietario";
    const q = new URLSearchParams(location.search);
    const explicito = String(q.get("perfil") || "").toLowerCase();
    if (TODOS.includes(explicito)) return explicito;
    const via = String(q.get("via") || "").toLowerCase();
    if (via === "adm" || /dashboard-adm\/index\.html/.test(document.referrer || "")) return "adm";
    return "comprador";
  }

  // A preferência do seletor só é usada quando a URL não traz um cargo explícito.
  function atual() {
    const q = new URLSearchParams(location.search);
    if (TODOS.includes(String(q.get("perfil") || "").toLowerCase())) return inferido();
    if (q.get("via") === "adm") return inferido();
    try {
      const salvo = String(localStorage.getItem(CHAVE) || "").toLowerCase();
      if (TODOS.includes(salvo)) return salvo;
    } catch (e) { /* storage indisponível */ }
    return inferido();
  }

  function salvar(perfil) {
    try { localStorage.setItem(CHAVE, perfil); } catch (e) { /* storage indisponível */ }
  }

  // HTML injetado via `nav` do UI.topo, logo abaixo do nome da página.
  function seletor(perfilAtual) {
    const opcoes = TODOS.map(p =>
      `<option value="${p}"${p === perfilAtual ? " selected" : ""}>${esc(ROTULO[p])}</option>`
    ).join("");
    return `<label class="perfil-sel">Ver como:
      <select id="visitas-cargo" data-act="visitas-perfil" aria-label="Cargo de teste">${opcoes}</select>
    </label>`;
  }

  // O kit dispara data-act só no clique; <select> muda com "change".
  document.addEventListener("change", ev => {
    if (!ev.target.matches?.('select[data-act="visitas-perfil"]')) return;
    const p = String(ev.target.value || "").toLowerCase();
    if (!TODOS.includes(p)) return;
    salvar(p);
    window.FluxoApp.perfil = p;
    LS.render();
  });

  window.PerfilVisitas = { TODOS, ROTULO, CHAVE, inferido, atual, salvar, seletor };
})();
