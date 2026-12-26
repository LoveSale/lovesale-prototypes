/* Módulos ADM · lugar dos módulos administrativos no menu lateral do Dashboard ADM.
   Fonte única para o Dashboard ADM (dashboard-adm/modulos-adm.js) e para a moldura dos módulos (components/modulos-adm/moldura-modulos.js).
   Os módulos são páginas próprias (app/adm/<modulo>/ e app/suporte/), fora do catálogo de cadastros (lib/modulos.js):
   não são cadastros da rede, por isso não entram no "Cadastre-se" da Home nem nos convites.
   Cada item vira um setor do menu: "href" abre a página do módulo; "rota" é uma tela dentro do Dashboard ADM.

   Lugar no menu (reunião de 14/12/2026):
   - Tecnologia: Mensagens ADM Interno, Mensagens de todos, Controle de Termos e Contratos Digitáveis no começo do grupo que já existe
     (Mensagens de todos é tela do Dashboard ADM, job Todas as Mensagens v3; por ora oculta no menu)
     e "Encerrar a sessão (PIN)" no fim dele (o grupo Módulos ADM saiu do menu em 17/12/2026; os links antigos
     #/setor/modulos-adm levam a Tecnologia);
   - Suporte: grupo próprio logo abaixo de Marketing, com os grids da ADM do Suporte e a visão geral no fim. */
(() => {
  'use strict';
  // links pela raiz do portal (LS.raiz): kit no Dashboard ADM, moldura-shim.js nas páginas dos módulos
  const raiz = window.LS.raiz;
  const svg = (...p) => '<svg viewBox="0 0 24 24">' + p.join('') + '</svg>';
  const SUP = raiz + 'app/suporte/index.html';
  const ICONE_SUP = svg('<circle cx="12" cy="12" r="9"></circle>', '<circle cx="12" cy="12" r="4"></circle>');

  // grupo: chave do grupo do menu onde o item entra ('tecnologia' e 'marketing' são chaves do catálogo do Roberto)
  const modulos = [
    { grupo: 'tecnologia', nome: 'Mensagens ADM Interno', chave: 'mensagens-adm', emoji: '💬', href: raiz + 'app/adm/mensagens/index.html',
      linha: 'Mensagens padrão, envio e grid', icone: svg('<path d="M4 5h16v11H8l-4 4z"></path>', '<path d="M8 9h8M8 12h5"></path>') },
    { grupo: 'tecnologia', nome: 'Mensagens de todos', chave: 'mensagens-de-todos', emoji: '📨', rota: 'mensagens-de-todos',
      linha: 'Mensagens de cada usuário · só leitura', icone: svg('<path d="M3 6h18v12H3z"></path>', '<path d="m3 7 9 6 9-6"></path>') },
    { grupo: 'tecnologia', nome: 'Controle de Termos', chave: 'controle-de-termos', emoji: '📜', href: raiz + 'app/adm/termos/index.html',
      linha: 'Termos de aceite e versões', icone: svg('<path d="M14 3H6v18h12V7z"></path>', '<path d="M14 3v4h4"></path>', '<path d="m9 14 2 2 4-4"></path>') },
    { grupo: 'tecnologia', nome: 'Contratos Digitáveis', chave: 'contratos-assinatura-digital', emoji: '✍️', href: raiz + 'app/adm/contratos/index.html',
      linha: 'Contratos da rede, variáveis e assinatura D4Sign', icone: svg('<path d="M4 20h16"></path>', '<path d="m14 4 6 6-9 9H5v-6z"></path>') },
    { grupo: 'suporte', nome: 'Falar com o líder', chave: 'suporte-lider', emoji: '👥', href: SUP + '#/adm/lider?o=menu',
      linha: 'Pedidos da equipe de cada líder', icone: svg('<circle cx="8" cy="9" r="3"></circle>', '<circle cx="16" cy="9" r="3"></circle>', '<path d="M2.5 20a5.5 5.5 0 0 1 11 0M10.5 20a5.5 5.5 0 0 1 11 0"></path>') },
    { grupo: 'suporte', nome: 'Problema técnico', chave: 'suporte-ti', emoji: '🛠️', href: SUP + '#/adm/ti?o=menu',
      linha: 'Protocolos SUP e prazo de 48 h', icone: svg('<path d="M14.5 6.5a4 4 0 0 0 5 5L12 19a2.1 2.1 0 0 1-3-3z"></path>', '<path d="M14.5 6.5 17 4l3 3-2.5 2.5"></path>') },
    { grupo: 'suporte', nome: 'Sugestões de melhorias', chave: 'suporte-sugestoes', emoji: '💡', href: SUP + '#/adm/sugestoes?o=menu',
      linha: 'Sugestões ao gestor', icone: svg('<path d="M9 18h6M10 21h4"></path>', '<path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"></path>') },
    { grupo: 'suporte', nome: 'Denúncias de condutas', chave: 'suporte-denuncias', emoji: '🔒', href: SUP + '#/adm/ouvidoria?o=menu',
      linha: 'Sigiloso · só o principal gestor', icone: svg('<rect x="4" y="10" width="16" height="11" rx="2"></rect>', '<path d="M8 10V7a4 4 0 0 1 8 0v3"></path>') },
    { grupo: 'suporte', nome: 'Protocolos atrasados (+48 h)', chave: 'suporte-atrasados', emoji: '⏰', href: SUP + '#/adm/atrasados?o=menu',
      linha: 'T.I. e ADM', icone: svg('<circle cx="12" cy="13" r="8"></circle>', '<path d="M12 9v4l3 2M9 2h6"></path>') },
    { grupo: 'suporte', nome: 'Visão geral', chave: 'suporte-visao-geral', emoji: '🆘', href: SUP + '#/adm',
      linha: 'Todos os grids e avisos do Suporte', icone: ICONE_SUP },
    { grupo: 'tecnologia-fim', nome: 'Encerrar a sessão (PIN)', chave: 'encerrar-sessao-pin', emoji: '🔒', rota: 'sair',
      linha: 'O próximo módulo pede o PIN', icone: svg('<rect x="4" y="10" width="16" height="11" rx="2"></rect>', '<path d="M8 10V7a4 4 0 0 1 8 0v3"></path>') }
  ];
  const setor = m => ({ ...m, logo: '' });
  const grupoSuporte = { nome: 'Suporte', chave: 'suporte', emoji: '🆘', setores: modulos.filter(m => m.grupo === 'suporte').map(setor) };
  const daTecnologia = modulos.filter(m => m.grupo === 'tecnologia' && !m.oculto).map(setor);
  const fimTecnologia = modulos.filter(m => m.grupo === 'tecnologia-fim').map(setor);
  // Tecnologia (chave do catálogo do Roberto): grupo onde ficam os módulos e o "Encerrar a sessão (PIN)".
  // Só para o caso de o catálogo não ter Tecnologia: os itens entram num grupo com o mesmo nome e a mesma chave.
  const TECNOLOGIA = 'tecnologia';
  const reservaTec = { nome: 'Tecnologia', chave: TECNOLOGIA, emoji: '🔧', setores: [] };
  // endereços antigos do grupo Módulos ADM (removido em 17/12/2026) → Tecnologia
  const CHAVES_ANTIGAS = { 'modulos-adm': TECNOLOGIA };

  // Põe os itens no catálogo do menu (LS.moldura.catalogo), uma vez só por página: Mensagens, Termos e Contratos no começo
  // de Tecnologia, "Encerrar a sessão (PIN)" no fim dele e o grupo Suporte logo abaixo de Marketing (sem Marketing, no fim).
  function instalar(catalogo) {
    if (!catalogo || catalogo.some(c => c.chave === grupoSuporte.chave)) return;
    let tec = catalogo.find(c => c.chave === TECNOLOGIA);
    if (!tec) catalogo.push(tec = reservaTec);
    tec.setores.unshift(...daTecnologia);
    tec.setores.push(...fimTecnologia);
    const mk = catalogo.findIndex(c => c.chave === 'marketing');
    catalogo.splice(mk >= 0 ? mk + 1 : catalogo.length, 0, grupoSuporte);
  }
  const grupos = [grupoSuporte];
  // Rolagem do menu lateral ao passar de uma página da ADM para outra (vale só para esta aba do navegador).
  const CHAVE_ROLAGEM = 'previa_adm_rolagem_menu';
  window.addEventListener('pagehide', () => {
    const menu = document.querySelector('.db-lateral');
    try { if (menu) sessionStorage.setItem(CHAVE_ROLAGEM, String(menu.scrollTop)); } catch (e) { /* sem armazenamento */ }
  });
  const rolagemDoMenu = () => { try { return Number(sessionStorage.getItem(CHAVE_ROLAGEM)) || 0; } catch (e) { return 0; } };
  window.PREVIA_MODULOS_ADM = { modulos, grupoSuporte, grupos, instalar, rolagemDoMenu, TECNOLOGIA, CHAVES_ANTIGAS,
    porChave: Object.fromEntries(modulos.map(m => [m.chave, m])) };
})();
