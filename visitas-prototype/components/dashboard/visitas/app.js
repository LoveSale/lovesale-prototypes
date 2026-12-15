/* Love Sale · Módulo de Visita ao Imóvel — telas desenhadas com as peças do Design Kit.
   LS.ui.* (ls-cadastro.js), LS.campos.* (ls-campos.js), LS.adm.* (componentes-adm.js).
   Nenhum componente/CSS local: o que mudar no kit muda aqui junto. */
(() => {
  "use strict";

  const LS = window.LS;
  const UI = LS.ui;
  const C = LS.campos;
  const ADM = LS.adm;
  const FD = window.FluxoDados;
  const API = window.ApiVisitas;
  const esc = LS.esc;

  // Rótulo → chave do perfil (Record, usado no <select> do kit).
  const PERFIS = {
    "Comprador": "comprador",
    "Corretor captador": "corretor",
    "Proprietário": "proprietario",
    "ADM Love Sale": "adm"
  };
  const RAIZ = LS.raiz;

  function topo(titulo, trilha) {
    return UI.topo({
      titulo,
      trilha: trilha || "Rede Love Sale · Visitas",
      voltar: "#/inicio",
      rotuloVoltar: "Voltar ao Visitas",
      tutorial: true
    });
  }

  function barra() {
    const a = window.FluxoApp;
    return `<div class="card"><div class="form-top"><h2>Módulo de Visita ao Imóvel ${UI.selo("v2 · fluxo v9", "azul")}</h2>
      <div class="linha">
        <a class="btn contorno" href="${esc(RAIZ)}index.html">☰ MENU SITE CLIENTES</a>
        <a class="btn contorno" href="${esc(RAIZ)}dashboard-adm/index.html">🔒 MENU ADM INTERNA</a>
        <a class="btn contorno" href="${esc(RAIZ)}app/kit/index.html">📘 DESIGN KIT</a>
      </div></div>
      <div class="linha">${C.html({ id: "perfil", l: "Ver como perfil", tipo: "select", opcoes: Object.keys(PERFIS) }, a.formState)}
      <span class="aviso">Protótipo: ações simulam o envio de WhatsApp/e-mail e gravam tudo no navegador.</span></div></div>`;
  }

  function inicio() {
    return topo("Visitas · Agendamento e visitações") + barra() + `
      <section class="hero-stage" id="inicio"><div class="hero-focus-panel"><div class="hero-content">
        ${UI.selo("REDE LOVE SALE · AGENDAMENTO E VISITAÇÕES", "azul")}
        <h1 class="hero-tagline">Visite o imóvel certo, no momento certo.</h1>
        <p class="hero-quote">Organize suas visitas: escolha o imóvel, combine o horário com um corretor da rede e acompanhe tudo em um só lugar.</p>
        <div class="hero-actions">
          <button type="button" class="bt-testes adm" data-act="fluxo-ir" data-v="imovel">🏠 QUERO VISITAR</button>
          <button type="button" class="btn contorno" data-act="fluxo-ir" data-v="corretor">ÁREA DE SERVIÇO</button>
        </div>
      </div></div></section>
      <section class="values">
        <div class="values-texto"><h2>Como funciona</h2><p>Da ficha do imóvel ao relatório depois da visita.</p></div>
        ${[
          ["1", "Pedido pelo site", "O usuário escolhe data e horários e pede a visita."],
          ["2", "Corretor opera", "Só o captador confirma, autoriza e envia ao proprietário."],
          ["3", "Dono aprova", "O proprietário confirma o mesmo dia e horário."],
          ["4", "Visita e relatório", "Depois da visita, o corretor registra o resultado."]
        ].map(([n, t, p]) => `<article class="value-card"><span class="value-icon">${n}</span><h2>${esc(t)}</h2><p>${esc(p)}</p></article>`).join("")}
      </section>`;
  }

  function fichaImovel() {
    const im = FD.IMOVEL;
    return topo("Ficha do imóvel · " + im.codigo) + barra() + `<main class="conteudo"><div class="card">
      <div class="form-top"><h2>${esc(im.titulo)}</h2>${UI.selo(im.bairro + " · " + im.cidade, "azul")}</div>
      <p class="mp">${esc(im.endereco)} · ${im.quartos} quartos · R$ ${im.preco.toLocaleString("pt-BR")}</p>
      <div class="aviso">Horários livres nesse dia: ${im.horarios.map(h => UI.selo(h, "cinza")).join(" ")}</div>
      <div class="rodape">
        <button type="button" class="btn contorno" data-act="fluxo-ir" data-v="inicio">◀ VOLTAR</button>
        <button type="button" class="bt-testes adm" data-act="fluxo-ir" data-v="pedido">🏠 QUERO VISITAR</button>
        <button type="button" class="btn contorno" data-act="fluxo-modal" data-v="maps">📍 Ver localização</button>
      </div></div></main>`;
  }

  const V = window.ValidacaoVisitas;

  function pedido() {
    const a = window.FluxoApp;
    // Cada campo sai da definição única em lib/validation/visitas.js (mesmo HTML do kit).
    const campo = id => {
      const f = V.CAMPOS_PEDIDO.find(x => x.id === id);
      return f ? C.html(f, a.formState, a.erros) : "";
    };
    return topo("Pedido de visita") + barra() + `<main class="conteudo">
      <form class="card form" data-forma="pedido">
        <div class="form-top"><h2>🏠 PEDIDO DE VISITA</h2></div>
        <p class="mp">Cadastro padrão · abre ao clicar em QUERO VISITAR</p>
        <div class="duo">
          <div class="card">
            <div class="sec-t">QUANDO</div>
            <div class="campos">${campo("dia")}${campo("hora")}${campo("pessoas")}${campo("acompanhantes")}</div>
            <div class="sec-t">MOTIVO DA VISITAÇÃO</div>
            ${campo("motivo")}
          </div>
          <div class="card">
            <div class="sec-t">CRÉDITO</div>
            ${campo("credito")}
            ${campo("venderAntes")}
            <div class="sec-t">Localização</div>
            ${campo("maps")}
            <div class="sec-t">OBSERVAÇÃO</div>
            ${campo("observacao")}
          </div>
        </div>
        <div class="rodape">
          <button type="button" class="btn contorno" data-act="fluxo-ir" data-v="imovel">◀ VOLTAR</button>
          <button type="button" class="btn azul" data-act="fluxo-enviar-pedido">📨 ENVIAR PEDIDO</button>
        </div>
      </form></main>`;
  }

  function pedidoEnviado(id) {
    const r = API.achar(id) || API.lista()[0];
    const m = FD.mensagem("V01", API.dados(r || { imovel: FD.IMOVEL.codigo, dia: "—", hora: "—", comprador: "—", credito: "" }));
    if (!r) return topo("Pedido não encontrado") + barra() + '<main class="conteudo"><div class="card"><p>Nenhum pedido encontrado.</p></div></main>';
    return topo("Pedido enviado") + barra() + `<main class="conteudo"><div class="card">
      <div class="form-top"><h2>✉ ${esc(m.codigo)} · ${esc(m.titulo)}</h2>${UI.selo("01 · PEDIDO ENVIADO", "amarelo")}</div>
      <p class="mp">${esc(m.texto).replace(/\n/g, "<br>")}</p>
      <div class="aviso">${esc(r.comprador)} · ${esc(r.imovel)} · ${esc(r.dia)} às ${esc(r.hora)}</div>
      <div class="rodape"><button type="button" class="btn azul" data-act="fluxo-ir" data-v="corretor">ABRIR GRID DE VISITAS →</button></div>
    </div></main>`;
  }

  function proprietario(id) {
    const r = API.achar(id);
    if (!r) return topo("Visita não encontrada") + barra() + '<main class="conteudo"><div class="card"><p>Visita não encontrada.</p></div></main>';
    const m = FD.mensagem("V06", API.dados(r));
    return topo("V06 · Pedido de visita ao imóvel") + barra() + `<main class="conteudo"><div class="card">
      <div class="form-top"><h2>✉ ${esc(m.codigo)} · ${esc(m.titulo)}</h2>${UI.selo(m.para, "azul")}</div>
      <p class="mp">${esc(m.texto).replace(/\n/g, "<br>")}</p>
      <div class="aviso">Termo 3 · ${esc(FD.TERMOS[2].texto)}</div>
      <div class="rodape">
        <button type="button" class="btn contorno" data-act="fluxo-ver-detalhes" data-id="${esc(r.id)}">VER DETALHES</button>
        <button type="button" class="btn verde" data-act="fluxo-resposta" data-id="${esc(r.id)}" data-v="sim">SIM</button>
        <button type="button" class="btn verm-cont" data-act="fluxo-ir" data-v="recusa/${esc(r.id)}">NÃO</button>
      </div></div></main>`;
  }

  function recusa(id) {
    const r = API.achar(id);
    if (!r) return topo("Visita não encontrada") + barra() + '<main class="conteudo"><div class="card"><p>Visita não encontrada.</p></div></main>';
    const a = window.FluxoApp;
    return topo("C05 · Recusa do proprietário") + barra() + `<main class="conteudo">
      <form class="card form" data-forma="recusa"><div class="form-top"><h2>Cadastro C05 · Recusa do proprietário</h2>${UI.selo(r.id, "azul")}</div>
        <div class="aviso">${esc(FD.MENSAGENS.V07.texto.split("\n")[0])}</div>
        ${C.html({ id: "motivoRecusa", l: "Motivo (clique em uma opção)", tipo: "chips", opcoes: ["Dia ocupado", "Imóvel em reforma", "Proprietário ausente", "Outro motivo"], req: true }, a.formState)}
        ${C.html({ id: "textoRecusa", l: "19. Favor explicar a recusa (3 linhas)", tipo: "area", linhas: 3, req: true }, a.formState)}
        <div class="rodape">
          <button type="button" class="btn contorno" data-act="fluxo-ir" data-v="proprietario/${esc(r.id)}">◀ VOLTAR</button>
          <button type="button" class="btn verm" data-act="fluxo-enviar-recusa" data-id="${esc(r.id)}">📨 ENVIAR RECUSA</button>
        </div></form></main>`;
  }

  function mensagens() {
    const itens = API.mensagens().map(m => ({
      tag: m.tag || "VISITA", cod: m.cod, titulo: m.titulo, texto: m.texto,
      quando: m.quando, lida: m.lida
    }));
    return topo("Mensagens padrão · V01 a V15") + barra() + `<main class="conteudo">
      <div class="card"><h2>Visão geral</h2><p class="mp">Mensagens V01 a V15 originadas do módulo de mensagens da ADM, enviadas neste protótipo.</p></div>
      ${UI.mensagens({ categorias: ["VISITA"], itens })}
      <div class="card"><h3>Padrões</h3>${Object.entries(FD.MENSAGENS).map(([cod, m]) =>
        `<p class="mp"><span class="cod">${esc(cod)}</span> · ${esc(m.titulo)} — ${esc(m.para)}</p>`).join("")}</div>
    </main>`;
  }

  function modal(tipo, id) {
    const r = id ? API.achar(id) : null;
    const a = window.FluxoApp;
    const dados = r ? API.dados(r) : {
      imovel: FD.IMOVEL.codigo, dia: "—", hora: "—", comprador: "—", corretor: FD.IMOVEL.corretor, maps: FD.IMOVEL.maps,
      lista: "IM-0346 · IM-0347 · IM-0351", cidade: FD.IMOVEL.cidade, bairros: FD.IMOVEL.bairro,
      quartos: FD.IMOVEL.quartos, valor: "R$ 900.000", tipo: "Apartamento", compra: "financiado"
    };
    if (tipo === "maps") {
      const m = FD.mensagem("V03", dados);
      return {
        titulo: "C03 · MAPS AO COMPRADOR",
        corpo: `<p class="mp">${esc(m.texto).replace(/\n/g, "<br>")}</p>` +
          C.html({ id: "envComprador", l: "Enviar para", tipo: "bool" }, a.formState) +
          C.html({ id: "envLider", l: "Líder", tipo: "bool" }, a.formState) +
          C.html({ id: "envVendedor", l: "Vendedor", tipo: "bool" }, a.formState),
        botoes: [
          { txt: "Cancelar", cls: "contorno" },
          { txt: "📨 ENVIAR", cls: "azul", fn: () => {
            const dest = [];
            if (a.formState.envComprador === "Sim") dest.push("Comprador");
            if (a.formState.envLider === "Sim") dest.push("Líder");
            if (a.formState.envVendedor === "Sim") dest.push("Vendedor");
            const ret = API.acoes.maps(id || "", dest);
            if (ret.erro) { LS.toast(ret.erro); return false; }
            LS.render();
            a.mostrarMensagem("V03", id);
            return false;
          } }
        ]
      };
    }
    if (tipo === "recusado") {
      return {
        titulo: "C06 · CANCELAMENTO DA VISITA",
        corpo: '<div class="campos">' +
          `<div class="campo"><span class="rot">20. Imóvel</span><span class="cod">${esc(dados.imovel)}</span></div>` +
          `<div class="campo"><span class="rot">21. Comprador</span><span>${esc(dados.comprador)}</span></div>` +
          "</div>" +
          C.html({ id: "cancelamentoMotivo", l: "22. Motivo do cancelamento (5 linhas)", tipo: "area", linhas: 5, req: true }, a.formState),
        botoes: [
          { txt: "Cancelar", cls: "contorno" },
          { txt: "📨 ENVIAR CANCELAMENTO", cls: "verm", fn: () => {
            const ret = API.acoes.cancelamento(id, a.formState.cancelamentoMotivo);
            if (ret.erro) { LS.toast(ret.erro); return false; }
            LS.render();
            a.mostrarMensagem("V11", id);
            return false;
          } }
        ]
      };
    }
    if (tipo === "resultado") {
      return {
        titulo: "C07 · RESULTADO CORRETOR",
        classe: "modal-formulario",
        corpo:
          C.secao({ titulo: "O IMÓVEL", sub: "Notas e o que mais chamou atenção.", campos: V.CAMPOS_RELATORIO.slice(0, 3) }, a.formState, a.erros) +
          C.secao({ titulo: "INTERESSE E PREÇO", sub: "Dados para negociar.", campos: V.CAMPOS_RELATORIO.slice(3) }, a.formState, a.erros),
        botoes: [
          { txt: "Cancelar", cls: "contorno" },
          { txt: "📨 ENVIAR RELATÓRIO", cls: "azul", fn: () => {
            const f = a.formState;
            if (!f.notaImovel || !f.limpeza || !f.interesse || !f.preco) {
              LS.toast("Preencha nota, limpeza, interesse e preço.");
              return false;
            }
            const ret = API.acoes.relatorio(id, {
              nota: Number(f.notaImovel), gostou: f.gostou || [], naoGostou: f.naoGostou || [],
              interesse: f.interesse, preco: f.preco, sugestaoPreco: f.sugestaoPreco || "",
              decisor: f.decisor, limpeza: Number(f.limpeza), objeto: f.objeto || ""
            });
            if (ret.erro) { LS.toast(ret.erro); return false; }
            LS.render();
            a.mostrarMensagem("V12", id);
            return false;
          } }
        ]
      };
    }
    if (tipo === "falar") {
      return {
        titulo: "💬 QUERO FALAR",
        corpo: `<p class="mp">WhatsApp de ${esc(dados.comprador)} ou do vendedor ${esc(FD.IMOVEL.proprietario)} (simulado).</p>`,
        botoes: [{ txt: "Fechar", cls: "contorno" }, { txt: "Abrir WhatsApp", cls: "verde", fn: () => LS.toast("WhatsApp simulado aberto.") }]
      };
    }
    if (tipo === "similares") {
      const m = FD.mensagem("V13", dados);
      return {
        titulo: "🏘️ IMÓVEIS SIMILARES · GRID 11",
        corpo: `<p class="mp">${esc(m.texto).replace(/\n/g, "<br>")}</p><div class="aviso">Mesmos quartos, mesma cidade e preço até 20% acima ou abaixo.</div>`,
        botoes: [
          { txt: "Cancelar", cls: "contorno" },
          { txt: "📨 ENVIAR AO COMPRADOR + V15", cls: "azul", fn: () => {
            const ret = API.acoes.similares(id);
            if (ret.erro) { LS.toast(ret.erro); return false; }
            LS.render();
            a.mostrarMensagem("V13", id);
            return false;
          } }
        ]
      };
    }
    return null;
  }

  window.FluxoTelas = {
    PERFIS, inicio, fichaImovel, pedido, pedidoEnviado, proprietario, recusa, mensagens, modal, barra, topo
  };
})();
