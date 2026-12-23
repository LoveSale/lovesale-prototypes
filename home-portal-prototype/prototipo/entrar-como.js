/* Love Sale · Página "Quem sou eu" da prévia (prototipo/entrar-como.html).
   ?papel=<role>[&reg=<código>]: entra direto na conta (sem senha). A ADM abre o Dashboard ADM e as outras roles abrem a Home.
   &ir=<página do portal>: depois de entrar, abre essa página (link de uma role aberto de fora: LS.linkDemo, em prototipo.js).
   Sem parâmetros: lista as roles, a conta demo completa de cada uma e todas as situações da semente. */
(() => {
  'use strict';

  const LS = window.LS;
  const D = LS.contasDemo;
  const esc = LS.esc;
  const raiz = document.getElementById('qse');
  const q = new URLSearchParams(location.search);
  const voltar = q.get('de') || LS.raiz + 'index.html';

  // "aguardando_lider" → "AGUARDANDO LIDER"; textos já em caixa alta ficam como estão.
  const situacao = r => String(r.status || (r.d?.nome_completo ? 'Cadastro iniciado' : 'Só login')).replace(/_/g, ' ').toUpperCase();

  // Só páginas das roles deste portal. No link do comprador, o código passa a ser o da conta demo.
  function destino(codigo) {
    const ir = q.get('ir');
    if (!ir) return '';
    const url = new URL(ir, LS.raiz);
    if (!['app/dashboard/', 'dashboard-adm/'].some(pasta => url.href.startsWith(LS.raiz + pasta))) return '';
    if (codigo === 'compradores') url.hash = url.hash.replace(/^#\/c\/[^/]+/, '#/c/' + D.atual().reg);
    return url.href;
  }

  function entrar(codigo, reg) {
    const p = D.obter(codigo);
    raiz.innerHTML = '<section class="card qse-aviso" role="status"><h2>Entrando como ' + esc(p?.nome || codigo) + (reg ? ' · ' + esc(reg) : '') + '...</h2>' +
      '<p class="mp">Preparando a conta demo e os cenários deste navegador.</p></section>';
    D.entrar(codigo, reg)
      .then(url => location.replace(destino(codigo) || url))
      .catch(e => {
        raiz.innerHTML = '<section class="card"><h2>Não foi possível entrar</h2><p class="mp">' + esc(e.message) + '</p>' +
          '<a class="btn contorno" href="' + esc(D.pagina()) + '">Ver todas as contas</a></section>';
      });
  }

  function linhas(p) {
    if (p.codigo === 'adm') return '';
    const regs = D.lista(p).filter(r => D.podeEntrar(p, r));
    if (!regs.length) return '';
    return '<details class="qse-situacoes"><summary>Todas as situações (' + regs.length + ')</summary>' +
      '<div class="tabwrap"><table class="gadv"><thead><tr><th>Código</th><th>Nome</th><th>Situação</th><th></th></tr></thead><tbody>' +
      regs.map(r =>
        '<tr><td>' + esc(r.id) + '</td><td>' + esc(D.nomeDe(r)) + '</td><td>' + esc(situacao(r)) + '</td>' +
        '<td><a class="btn contorno" href="' + esc(D.pagina(p.codigo, r.id)) + '">Entrar</a></td></tr>'
      ).join('') +
      '</tbody></table></div></details>';
  }

  function listar() {
    const eu = D.atual();
    raiz.innerHTML = '<section class="card"><div class="linha qse-topo"><a class="btn contorno" href="' + esc(voltar) + '">← Voltar</a>' +
      '<p class="mp">Você está como: <b>' + (eu ? esc(eu.papel.nome + ' · ' + eu.nome + (eu.reg ? ' · ' + eu.reg : '')) : 'visitante (sem conta)') + '</b></p>' +
      '<button type="button" class="btn contorno" data-qse-sair>Sair de todas as contas</button></div>' +
      '<p class="mp">Só prévia: entra sem criar conta e sem senha. A conta demo de cada role é a mais completa, com os cenários prontos.</p></section>' +
      '<p class="mp" role="status">Carregando as contas...</p>';
    D.carregar()
      .then(() => {
        raiz.lastElementChild.remove();
        raiz.insertAdjacentHTML('beforeend', D.PAPEIS.map(p => {
          const demo = p.codigo === 'adm' || typeof p.demo === 'function' ? null : D.lista(p).find(r => r.id === p.demo);
          return '<section class="card qse-papel"><div class="linha"><span class="qse-ico" aria-hidden="true">' + p.ico + '</span>' +
            '<div class="qse-txt"><h2>' + esc(p.nome) + '</h2><p class="mp">' + esc(p.sub) + (demo ? ' · ' + esc(D.nomeDe(demo) + ' · ' + demo.id) : '') + '</p></div>' +
            '<a class="btn verm" href="' + esc(D.pagina(p.codigo)) + '">Entrar na conta demo</a></div>' + linhas(p) + '</section>';
        }).join(''));
      })
      .catch(e => LS.toast('Não foi possível carregar as contas: ' + e.message));
  }

  raiz.addEventListener('click', ev => {
    if (!ev.target.closest('[data-qse-sair]')) return;
    D.sairDeTudo();
    LS.irHome();
  });

  if (q.get('papel')) entrar(q.get('papel'), q.get('reg') || '');
  else listar();
})();
