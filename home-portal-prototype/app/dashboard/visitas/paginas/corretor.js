/* Páginas do corretor: grid P2 e C02 (tela de visitação). Só HTML. */
(() => {
  "use strict";

  const LS = window.LS;
  const UI = LS.ui;
  const ADM = LS.adm;
  const C = LS.campos;
  const FD = window.FluxoDados;
  const API = window.ApiVisitas;
  const esc = LS.esc;
  const P = (window.PaginasVisitas = window.PaginasVisitas || {});
  const comum = () => window.AppVisitas.comum;

  P.grid = function grid() {
    const a = window.FluxoApp;
    const pode = a.perfil === "corretor";
    const linhas = API.lista().map(r => {
      // Se não pode operar, não vê: a coluna Ações não é desenhada.
      const acoes = pode ? [
        ADM.gbGrade({ ico: "📂", txt: "Abrir", act: "fluxo-abrir-visita", id: r.id, prim: true }),
        ADM.gbGrade({ ico: "✅", txt: "Confirmar", act: "fluxo-confirmar", id: r.id, feito: r.status >= 2 }),
        ADM.gbGrade({ ico: "🏠", txt: "Autorizar", act: "fluxo-autorizar", id: r.id, feito: r.status >= 4 }),
        ADM.gbGrade({ ico: "💳", txt: "Análise", act: "fluxo-credito", id: r.id, feito: !!r.analiseCredito }),
        ADM.gbGrade({ ico: "📍", txt: "Maps", act: "fluxo-modal-maps", id: r.id, feito: !!r.maps }),
        ADM.gbGrade({ ico: "💬", txt: "Quero falar", act: "fluxo-modal-falar", id: r.id })
      ].join("") : "";
      const st = FD.status(r.status);
      return `<tr>${ADM.codNome({ cod: r.id, nome: r.comprador, detalhe: r.imovel })}
        ${UI.cel(r.dia)}${UI.cel(r.hora)}${UI.cel(r.motivo)}${UI.cel(r.credito)}
        ${pode ? `<td class="acoes">${acoes}</td>` : `<td>${UI.selo(st.nome, st.cor.replace(/^s-/, ""))}</td>`}</tr>`;
    });
    return comum().topo("ADM · Grid P2 · Pedidos de visita") + comum().barra() + `<main class="conteudo">${ADM.grade({
      titulo: "GRID P2 · Pedidos de visita",
      desc: `${FD.GRIDS.P2.nome} — ${FD.GRIDS.P2.para}. O proprietário só recebe o pedido após a autorização do captador.`,
      gpadT: "PEDIDOS DE VISITA · " + FD.GRIDS.P2.para,
      // A primeira célula já traz nome/ID do pedido, sob "Nome comprador".
      // Número de colunas do cabeçalho = número de células da linha.
      colunas: ["Nome comprador", "Dia visita", "Hora visita", "Motivo", "Crédito"].concat(pode ? ["Ações"] : ["Status"]),
      linhas
    })}</main>`;
  };

  P.telaCorretor = function telaCorretor(id) {
    const r = API.achar(id);
    if (!r) return comum().topo("Visita não encontrada") + comum().barra() + '<main class="conteudo"><div class="card"><p>Visita não encontrada.</p></div></main>';
    const a = window.FluxoApp;
    const V = window.ValidacaoVisitas;
    const pode = a.perfil === "corretor";
    const motivo = pode ? "" : "Somente o corretor captador opera a visita (Regra 1).";
    const modais = ["maps", "falar", "recusado", "resultado", "similares"];

    const motivoEtapa = (b) => {
      const s = r.status;
      if (b.acao === "confirmar" && s >= 2) return "Dia e hora já confirmados (status 02).";
      // Ordem do fluxo: confirmar (01→02) vem antes de autorizar o proprietário.
      if (b.acao === "autorizar" && s < 2) return "Confirme o dia e a hora antes de autorizar.";
      if (b.acao === "autorizar" && s >= 4) return "Proprietário já autorizado (status 04).";
      if (b.acao === "credito" && r.analiseCredito) return "Link de análise rápida já enviado.";
      if (b.acao === "maps" && r.maps) return "Localização já enviada.";
      // "CONFIRMADO" é a última confirmação: exige SIM do proprietário (status 05).
      if (b.acao === "confirmado" && s < 5) return "Aguarde a resposta SIM do proprietário.";
      if (b.acao === "confirmado" && !r.aprovadoProprietario) return "Aguarde a resposta SIM do proprietário.";
      if (b.acao === "confirmado" && s >= 8) return "Visita já confirmada (status 08).";
      if (b.acao === "recusado" && s >= 9) return "Visita já cancelada (status 09).";
      if (b.acao === "resultado" && ![8, 10].includes(s)) return "O relatório é liberado depois da visita.";
      return "";
    };
    // Cartão de ação no padrão de Lojas/fluxo-cadastros: ícone + título +
    // descrição curta DENTRO do .btn do kit. .campos dá o espaçamento vertical.
    const botoes = '<div class="campos">' + FD.BOTOES_CORRETOR.map(b => {
      const act = modais.includes(b.acao) ? "fluxo-modal-" + b.acao : "fluxo-" + b.acao;
      const bloq = motivo || motivoEtapa(b);
      return `<button type="button" class="btn visitas-acao w100 ${b.acao === "confirmar" ? "azul" : "contorno"}"
          data-act="${bloq ? "g-bloq" : act}" data-acao="${act}" data-id="${esc(r.id)}" data-motivo="${esc(bloq)}"><span>${b.icone} ${esc(b.nome)}</span><small>${esc(b.resumo)}</small></button>`;
    }).join("") + "</div>";

    const st = FD.status(r.status);
    if (a.formStateVisitaId !== r.id) {
      a.formStateVisita = {
        perfil: a.formState.perfil,
        dia: r.dia, hora: r.hora, pessoas: String(r.pessoas), acompanhantes: r.acompanhantes || "",
        motivo: r.motivo, credito: r.credito, venderAntes: r.venderAntes || "Não",
        maps: r.maps ? "Sim" : "Não", observacao: r.observacao || ""
      };
      a.formStateVisitaId = r.id;
    }
    // Regra 1: corretor edita; líder e ADM veem os mesmos dados em só leitura.
    // O kit só aplica `travado` em texto/select; area/chips/bool/multi precisam
    // ser desenhados como leitura (mesmas classes .campo/.rot/.inp-trav do kit).
    const campo = key => {
      const f = V.CAMPOS_PEDIDO.find(x => x.id === key);
      if (!f) return "";
      if (pode) return C.html(f, a.formStateVisita, a.erros);
      const valor = a.formStateVisita?.[f.id];
      const texto = Array.isArray(valor) ? valor.join(", ") : (valor || "—");
      return `<div class="campo"><span class="rot">${esc(f.l)}</span><div class="inp-trav">${esc(texto)}</div></div>`;
    };
    const historico = (r.historico || []).map(h => `<li><b>${esc(h[0])}</b> · ${esc(h[1])}</li>`).join("");
    const recusa = r.recusaMotivo ? `<div class="card"><div class="sec-t">RECUSA DO PROPRIETÁRIO · GRID 2-N</div>
        <p class="mp">${esc(r.recusaMotivo)}</p>
        <button type="button" class="btn verm-cont" data-act="fluxo-modal-recusado" data-id="${esc(r.id)}">🚫 RECUSADO · CANCELAR COM MOTIVO</button></div>` : "";
    const relatorio = r.relatorio ? `<div class="card"><div class="sec-t">RESULTADO CORRETOR · C07</div><div class="campos">
        ${[["Nota do imóvel", r.relatorio.nota], ["Interesse", r.relatorio.interesse], ["Preço", r.relatorio.preco], ["Decisor presente", r.relatorio.decisor], ["Limpeza", r.relatorio.limpeza]]
          .map(([l, v]) => `<div class="campo"><span class="rot">${esc(l)}</span><span>${esc(v ?? "—")}</span></div>`).join("")}
      </div></div>` : "";

    return comum().topo("C02 · Tela de visitação do corretor", undefined, true) + comum().barra() + `<main class="conteudo">
      <div class="fc-comparacao visitas-colunas${pode ? "" : " somente-leitura"}">
        ${pode ? `<div class="card visitas-acoes"><div class="sec-t">VISITAÇÃO · CORRETOR</div>${botoes}</div>` : ""}
        <div>
          <div class="card">
            <div class="form-top"><h2>🏠 VISITAÇÃO · ÁREA DE SERVIÇO DO CORRETOR</h2></div>
            <p class="mp">${pode ? "Cadastro de visitação enviado pelo comprador · operar pelos botões da esquerda" : "Somente o corretor captador opera esta visita. Acompanhe o status e os dados abaixo."}</p>
            <div class="aviso">STATUS DA VISITA: <b>${esc(st.nome)}</b> · atualiza sozinho a cada passo do fluxo</div>
            <div class="ficha">
              <div class="card">
                <div class="sec-t">PEDIDO DE VISITA</div>
                <div class="campos">
                  <div class="campo"><span class="rot">Visita</span><span class="cod">${esc(r.id)}</span></div>
                  <div class="campo"><span class="rot">Nome do comprador</span><span>${esc(r.comprador)}</span></div>
                  <div class="campo"><span class="rot">Código do imóvel</span><span class="cod">${esc(r.imovel)}</span></div>
                  ${campo("dia")}${campo("hora")}${campo("pessoas")}${campo("acompanhantes")}
                </div>
                <div class="sec-t">MOTIVO DA VISITAÇÃO</div>
                ${campo("motivo")}
              </div>
              <div class="card">
                <div class="sec-t">CRÉDITO</div>
                ${campo("credito")}${campo("venderAntes")}
                <div class="sec-t">Localização</div>
                ${campo("maps")}
                <div class="sec-t">OBSERVAÇÃO</div>
                ${campo("observacao")}
              </div>
            </div>
            ${pode ? `<div class="rodape tut-bts">
              <button type="button" class="btn contorno" data-act="fluxo-voltar">◀ VOLTAR</button>
              <button type="button" class="btn azul" data-act="fluxo-enviar-comprador" data-id="${esc(r.id)}" title="Envia ao comprador os dados já conferidos na C02; não confirma a visita — use CONFIRMAR à esquerda.">📨 ENVIAR PARA COMPRADOR</button>
            </div>
            <p class="mp">Para confirmar a visita e avisar o proprietário, use o botão ✅ CONFIRMAR à esquerda. "Enviar para comprador" apenas reenvia os dados do cadastro.</p>` : ""}
          </div>
          ${recusa}${relatorio}
          <div class="card"><div class="sec-t">Histórico do cadastro</div><ul class="hist">${historico}</ul></div>
        </div>
      </div>
    </main>`;
  };
})();
