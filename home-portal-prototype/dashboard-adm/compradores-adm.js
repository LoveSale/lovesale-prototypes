/* ===== Dashboard ADM · COMPRADORES (job Compradores v11, 20/12/2026) =====
   Pessoas & contratação › Cadastros › Compradores: primeiro quadro dos cadastros (20/12/2026),
   rota própria #/compradores dentro da moldura da ADM. O endereço antigo #/novos-compradores leva para cá.
   Ficha do comprador em página própria (📂 Abrir): #/compradores/ficha/CMP-0000. Imóveis compatíveis: #/compradores/imoveis/CMP-0000.
   GRID padrão dos cadastros (24/12/2026), montado em components/dashboard/compradores/grade.js com as mesmas linhas do líder e do corretor: busca, abas por etapa, Filtrar e Enviar ao líder.
   Regras em lib/api/compradores.js. Carregado depois de app-adm.js e mensagens-todos.js. */
(() => {
  'use strict';

  const LS = window.LS;
  const ADM = LS.adm;
  const esc = LS.esc;
  const G = window.CompradoresGrade;
  const API = window.ApiCompradores;
  const ROTA = 'compradores';
  const ROTA_ANTIGA = 'novos-compradores';
  const raiz = { txt: 'Gestão de administração interna LoveSale', curto: 'Administração Interna', act: 'adm-inicio' };
  const { grupoCadastros, setorCadastros } = LS.moldura;
  const cadastros = { txt: setorCadastros?.nome || 'Cadastros', act: 'ir', v: 'setor/cadastros' };

  // Quadro no começo de Cadastros: total de compradores e os que estão sem líder há mais de 24 horas.
  ADM.quadrosCadastrosAntes.push(() => {
    const total = API.lista().length;
    const semLider = API.semLider24h().length;
    return {
      tit: 'Compradores',
      emoji: '🏠',
      act: 'ir',
      v: ROTA,
      linha: total + ' comprador(es) · ' + API.chegaramHoje() + ' chegaram hoje',
      pendencias: semLider
    };
  });

  const perfil = { papel: 'adm', nome: 'ADM interna' };
  const grid = { txt: 'Compradores', act: 'ir', v: ROTA, role: true };
  function tela(ficha, imoveis = null) {
    const trilha = [raiz];
    if (grupoCadastros) trilha.push({ txt: grupoCadastros.nome, act: 'adm-setor', v: grupoCadastros.chave });
    trilha.push(cadastros);
    if (!ficha) return [ROTA, 'Compradores', ADM.shell({ trilha: [...trilha, grid], voltar: cadastros, miolo: G.tela({ perfil }) })];
    // #/compradores/ficha/CMP-0000 (24/12/2026) · #/compradores/imoveis/CMP-0000 (29/12/2026)
    const miolo = imoveis ? G.telaImoveis({ perfil, id: ficha }) : G.telaFicha({ perfil, id: ficha });
    const titulo = miolo ? (imoveis ? 'Imóveis compatíveis ' : 'Ficha ') + ficha : 'Cadastro não encontrado';
    return [ROTA + (imoveis ? '-imoveis' : '-ficha'), 'Compradores · ' + titulo, ADM.shell({
      trilha: [...trilha, grid, { txt: titulo }],
      voltar: imoveis?.daFicha ? { txt: 'Ficha', act: 'ir', v: ROTA + '/ficha/' + ficha } : grid,
      miolo: miolo || ADM.naoEncontrado({ titulo, texto: 'Não existe cadastro com o código <b>' + esc(ficha) + '</b> em Compradores.', rota: ROTA, nome: 'Compradores' })
    })];
  }

  // ---------- botão SPC: a ADM consulta e registra, ou encaminha a um correspondente (22/12/2026) ----------
  LS.acao('cmp-spc', el => {
    const r = API.obter(el.dataset.id);
    if (!r) return;
    const motivo = API.bloqueio(r, 'cmp-spc');
    if (motivo) return LS.toast(motivo);
    ADM.consultaSpc({
      id: r.id, nome: API.nome(r), cpf: r.d.cpf, spc: r.spc, de: 'comprador', resultados: API.RESULTADO_SPC, quando: API.quando,
      registrar: (codigo, texto) => {
        const ret = API.acoes.registrarSpc(r.id, codigo, texto);
        if (ret.ok) G.resultado(ret, 'SPC registrado pela ADM.');
        return ret;
      },
      encaminhar: cor => {
        const ret = API.acoes.encaminharSpc(r.id, cor);
        G.resultado(ret, 'SPC encaminhado.');
        return { ...ret, pedido: ret.r?.spc?.pedido };
      }
    });
  });

  ADM.ligarBusca(texto => {
    if (LS.rota().split('/')[0] === ROTA) G.buscar(texto);
  });

  const renderAnterior = LS.app.render.bind(LS.app);
  LS.app.render = function (rota) {
    const parte = String(rota || '').split('/')[0];
    if (LS.auth.atual()?.role !== 'SUPERADM' || ![ROTA, ROTA_ANTIGA].includes(parte)) return renderAnterior(rota);
    // Endereço antigo (Clientes e negócios › Novos compradores): troca pelo novo sem deixar o antigo no histórico.
    if (parte === ROTA_ANTIGA) history.replaceState(null, '', location.pathname + location.search + '#/' + ROTA);
    const [, pagina, id, origem] = String(rota).split('/');
    const r = tela(['ficha', 'imoveis'].includes(pagina) ? id || '?' : '', pagina === 'imoveis' ? { daFicha: origem === 'ficha' } : null);
    this._tela = { id: r[0], nome: r[1] };
    return r[2];
  };
  // Outra aba gravou (o comprador salvou um cadastro, o líder enviou ao liderado): o grid e o quadro se atualizam na hora.
  API.st.aoAlterarEmOutraAba(['cadastros'], () => {
    const parte = LS.rota().split('/')[0];
    if (parte === ROTA || LS.rota() === 'setor/cadastros') LS.render();
  });
})();
