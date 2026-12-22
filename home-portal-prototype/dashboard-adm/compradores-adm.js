/* ===== Dashboard ADM · COMPRADORES (job Compradores v11, 20/12/2026) =====
   Pessoas & contratação › Cadastros › Compradores: primeiro quadro dos cadastros (pedido do Roberto, 20/12/2026),
   rota própria #/compradores dentro da moldura da ADM. O endereço antigo #/novos-compradores leva para cá.
   Fase 1 do módulo: só na ADM. É o mesmo grid do líder e do corretor (components/dashboard/compradores/grade.js),
   com os botões NOVOS COMPRADORES, LÍDER (envio ao líder da cidade) e FILTRAR à esquerda.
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

  function tela() {
    const trilha = [raiz];
    if (grupoCadastros) trilha.push({ txt: grupoCadastros.nome, act: 'adm-setor', v: grupoCadastros.chave });
    trilha.push(cadastros, { txt: 'Compradores' });
    const pagina = LS.raiz + API.PAGINA;
    const atalhos =
      '<p class="previa-nota" role="note">Fase 1 (só na ADM): o cadastro do comprador abre em <a href="' + esc(pagina) + '">login rápido do comprador</a>. ' +
      'O grid do líder e o do corretor ficam em <a href="' + esc(pagina + '#/lider') + '">visão do líder</a> e <a href="' + esc(pagina + '#/meus') +
      '">visão do corretor</a>. A área de serviço de quem indica compradores entra depois do OK do gestor.</p>';
    const voltar = { href: LS.raiz + 'dashboard-adm/index.html#/setor/cadastros', sub: cadastros.txt };
    const miolo = '<div class="hub tm-hub">' + atalhos + G.tela({ perfil: { papel: 'adm', nome: 'ADM interna' }, voltar }) + '</div>';
    return [ROTA, 'Compradores', ADM.shell({ trilha, voltar: cadastros, miolo })];
  }

  // ---------- botão SPC: a ADM consulta e registra, ou encaminha a um correspondente (Roberto, 22/12/2026) ----------
  const { opcao, escolhido, resultado } = G;
  // O LS.modal fecha depois do clique: o próximo pop-up abre no ciclo seguinte.
  const depois = fn => () => {
    setTimeout(fn, 0);
  };
  const info = (rot, val) => '<p class="mp"><b>' + esc(rot) + ':</b> ' + esc(val) + '</p>';
  const codigoResultado = txt => Object.keys(API.RESULTADO_SPC).find(k => API.RESULTADO_SPC[k] === txt) || '';
  const consultarSpc = r =>
    ADM.consultar({
      titulo: 'Consultar SPC · ' + r.id,
      topo: '<b>' + esc(API.nome(r)) + '</b><br>CPF ' + esc(r.d.cpf) + ' · consulta autorizada pelo comprador',
      rotulo: 'Resultado do SPC',
      opcoes: Object.values(API.RESULTADO_SPC),
      detalhe: { rotulo: 'Pendências encontradas', quando: v => v === API.RESULTADO_SPC.COM_RESTRICOES },
      aoRegistrar: v => {
        const ret = API.acoes.registrarSpc(r.id, codigoResultado(v.resultado), v.texto);
        if (ret.ok) resultado(ret, 'SPC registrado pela ADM.');
        return ret;
      }
    });
  const encaminharSpc = r => {
    const lista = [{ id: 'SUPERADMIN', nome: 'Superadmin (Armando · ADM)', cidade: '' }, ...window.ApiCorrespondentes.vitrine()];
    LS.modal({
      titulo: 'Encaminhar SPC · ' + r.id,
      corpo: '<p class="mp">Escolha quem vai consultar o SPC de <b>' + esc(API.nome(r)) + '</b>. O pedido entra na fila com prazo de 24 horas e o correspondente é avisado.</p>' +
        '<div class="lider-lista">' + lista.map(c => opcao(c.nome, c.id, [c.id, c.cidade].filter(Boolean).join(' · '), false)).join('') + '</div>',
      botoes: [
        { txt: 'Cancelar', cls: 'contorno' },
        {
          txt: 'ENCAMINHAR',
          cls: 'azul',
          fn: caixa => {
            const cor = escolhido(caixa);
            if (!cor) return LS.toast('Escolha o correspondente.'), false;
            const ret = API.acoes.encaminharSpc(r.id, cor);
            if (!resultado(ret, 'SPC encaminhado.')) return false;
            ADM.destinoDependencia('correspondentes/consultas', 'A consulta de SPC deste comprador aguarda a resposta do correspondente.', ret.r.spc.pedido);
          }
        }
      ]
    });
  };
  LS.acao('cmp-spc', el => {
    const r = API.obter(el.dataset.id);
    if (!r) return;
    const motivo = API.bloqueio(r, 'cmp-spc');
    if (motivo) return LS.toast(motivo);
    const s = r.spc;
    const aguardando = s?.status === 'aguardando';
    const situacao = !s
      ? '<p class="mp">Consulte você mesmo e registre o resultado, ou encaminhe para um correspondente bancário.</p>'
      : aguardando
        ? '<p class="aviso">Aguardando a resposta de <b>' + esc(s.por) + '</b> (pedido ' + esc(s.pedido) + '). Se você consultar aqui, esse pedido é fechado.</p>'
        : info('Resultado', API.RESULTADO_SPC[s.resultado]) + (s.pendencias ? info('Pendências', s.pendencias) : '') +
          info('Quem consultou', s.por) + info('Quando', API.quando(s.em));
    LS.modal({
      titulo: 'SPC · ' + API.nome(r),
      corpo: situacao,
      botoes: [
        { txt: s && !aguardando ? 'Consultar de novo' : 'Consultar (ADM)', cls: 'azul', fn: depois(() => consultarSpc(r)) },
        ...(aguardando ? [] : [{ txt: 'Encaminhar ao correspondente', cls: 'contorno', fn: depois(() => encaminharSpc(r)) }]),
        { txt: 'Fechar', cls: 'contorno' }
      ]
    });
  });

  const renderAnterior = LS.app.render.bind(LS.app);
  LS.app.render = function (rota) {
    const parte = String(rota || '').split('/')[0];
    if (LS.auth.atual()?.role !== 'SUPERADM' || ![ROTA, ROTA_ANTIGA].includes(parte)) return renderAnterior(rota);
    // Endereço antigo (Clientes e negócios › Novos compradores): troca pelo novo sem deixar o antigo no histórico.
    if (parte === ROTA_ANTIGA) history.replaceState(null, '', location.pathname + location.search + '#/' + ROTA);
    const r = tela();
    this._tela = { id: r[0], nome: r[1] };
    return r[2];
  };
  // Outra aba gravou (o comprador salvou um cadastro, o líder enviou ao liderado): o grid e o quadro se atualizam na hora.
  API.st.aoAlterarEmOutraAba(['cadastros'], () => {
    const parte = LS.rota().split('/')[0];
    if (parte === ROTA || LS.rota() === 'setor/cadastros') LS.render();
  });
})();
