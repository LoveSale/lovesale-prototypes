/* Locatários na ADM (PDF de 01/01/2027): Novo locatário (P3), ficha com os 11 botões (P4), enviar link (P2) e correspondente (P6).
   As telas são as mesmas do líder e do corretor: components/dashboard/locatarios/grade.js. Toda mudança passa por ApiLocatarios.acoes. */
(() => {
  'use strict';
  const LS = window.LS;
  const ADM = LS.adm;
  const D = window.LocatariosDados;
  const API = window.ApiLocatarios;
  const G = window.LocatariosGrade;
  const MOD = LS.modulos.obter('locatarios');
  const perfil = { papel: 'adm', nome: 'ADM interna' };
  const msgs = () => API.mensagens().filter(m => m.para === 'ADM');
  const shell = (trilha, miolo, voltar = '') => ADM.shell({
    trilha: ADM.trilha(MOD, ...trilha), voltar: { act: 'ir', v: voltar || MOD.codigo }, msgs: msgs().filter(m => !m.lida).length, miolo
  });
  ADM.ligarBusca(texto => {
    if (LS.rota().split('/')[0] === MOD.codigo) G.buscar(texto);
  });

  ADM.registrar({
    ...MOD, icone: 'locacao', existe: id => !!API.obter(id), tutorial: D.TUTORIAL, tutorialSub: 'Cadastro do locatário',
    lembrete: () => API.lembrarAdm('ADM', API.lista().filter(API.aguardaAdm).map(r => r.id + ' · ' + API.nome(r) + ': ' + r.status)),
    grid: r => [API.grupoCadastro(r)],
    situacao: r => [r.status, D.cor(r.status)],
    linha: () => ADM.totalRegistros(API.lista().length) + ' · ' + API.lista().filter(API.aguardaAdm).length + ' pendente(s)',
    rotas(rota) {
      if (rota === 'mensagens') {
        return ['loc-mensagens', 'Mensagens', ADM.telaMensagens(MOD, msgs(), [...new Set(window.LocatariosMensagens.map(m => m.tag))], () => API.marcarLidas(m => m.para === 'ADM'), true)];
      }
      if (rota === 'mensagens-padrao') {
        return ['loc-mensagens-padrao', 'Mensagens padrão', shell([{ txt: 'Mensagens padrão' }], ADM.mensagensPadrao({
          itens: window.LocatariosMensagens, sel: ADM.estado(MOD.codigo).msgPadrao, formatar: true, previa: m => ADM.previaMensagem(m.titulo, m.texto, m.codigo, true)
        }))];
      }
      // Os quadros da ADM abrem por grupo (locatarios/pendentes): aqui é tudo o mesmo grid.
      if (Object.hasOwn(ADM.gruposCadastro, rota)) {
        G.filtro.status = rota === 'preenchendo' ? 'preenchendo' : '';
        history.replaceState(null, '', location.pathname + location.search + '#/' + MOD.codigo);
        rota = '';
      }
      const t = G.tela({ perfil, rota });
      if (!t) return null;
      if (t.reg || rota.startsWith('ficha/')) registrarAbertura(rota);
      const grid = { txt: 'Novo locatário' };
      return [t.id + (rota.includes('/') ? '-' + rota.split('/')[1] : ''), 'ADM · Locatários · ' + t.titulo,
        shell([rota ? { ...grid, act: 'ir', v: MOD.codigo } : grid, ...(t.trilha ? [{ txt: t.trilha.split(' › ').pop() }] : [])], t.html, t.voltar === 'ficha' ? MOD.codigo + '/ficha/' + t.reg : t.voltar ? MOD.codigo : 'setor/cadastros')];
    }
  });
  // LGPD: abrir a ficha mostra os dados completos, e o acesso fica gravado no cadastro (uma vez por abertura).
  let aberta = '';
  function registrarAbertura(rota) {
    if (aberta === rota) return;
    aberta = rota;
    API.registrarConsultaFicha(rota.split('/')[1], 'dados');
  }
  window.addEventListener('ls:render', () => {
    if (aberta && LS.rota() !== MOD.codigo + '/' + aberta) aberta = '';
  });

  // Clientes e negócios › Locatários abre o mesmo grid, sem deixar o endereço do setor no histórico.
  const renderAnterior = LS.app.render.bind(LS.app);
  LS.app.render = function (rota) {
    if (rota !== 'setor/locatarios' || LS.auth.atual()?.role !== 'SUPERADM') return renderAnterior(rota);
    history.replaceState(null, '', location.pathname + location.search + '#/' + MOD.codigo);
    return renderAnterior.call(this, MOD.codigo);
  };
})();
