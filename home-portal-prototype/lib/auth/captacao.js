/* Quem pode captar imóvel (protótipo): lê a conta deste navegador, a mesma do Login e do botão "Quem sou eu".
   Usado por Captar Imóvel e Lojas Comerciais. Regra do kit: captação é de corretores e líderes de venda; a ADM acompanha.
   Vale só no protótipo: no sistema real a permissão vem do backend.
   Depende de lib/modulos.js, lib/kit/ls-base.js, lib/auth/sessao.js e lib/auth/contas-cadastro.js. */
(() => {
  'use strict';

  const LS = window.LS;
  if (!LS?.auth || !LS.contaCadastro) return;

  // Situações do cadastro que liberam a captação em cada role.
  const LIBERA = Object.freeze({ corretores: ['ativo'], lideres: ['verificado', 'ativo'] });
  const TIPO = Object.freeze({ corretores: 'corretor', lideres: 'lider' });
  const NS_COMPRADORES = 'ls-compradores-v1'; // fora do catálogo lib/modulos.js

  // null = visitante. tipo: 'adm' | 'corretor' | 'lider' | 'outro'. captar: pode criar e editar as próprias captações.
  function conta() {
    const adm = LS.auth.atual();
    if (adm) return { tipo: 'adm', adm: true, captar: false, id: '', nome: adm.nome, papel: 'SuperADM' };
    const c = LS.contaCadastro.atual();
    if (!c) {
      const comprador = LS.store(NS_COMPRADORES).ler('sessao', null);
      return comprador?.id ? { tipo: 'outro', adm: false, captar: false, id: comprador.id, nome: comprador.id, papel: 'Comprador' } : null;
    }
    const registro = c.reg ? LS.store(c.ns).ler('cadastros', []).find(r => r.id === c.reg) : null;
    return {
      tipo: TIPO[c.modulo] || 'outro', adm: false, captar: !!registro && !!LIBERA[c.modulo]?.includes(registro.status),
      id: c.reg, nome: c.nome, papel: c.papel, rotulo: c.rotulo, caminho: c.caminho
    };
  }
  const ehCaptador = eu => eu?.tipo === 'corretor' || eu?.tipo === 'lider';

  // Cartão padrão Love Sale (o mesmo da Área de trabalho) para quem não pode abrir a tela. acao: [texto, endereço].
  function cartao({ titulo, texto, acao, criarConta = false }) {
    const bt = ([txt, href], cls) => '<a class="btn ' + cls + ' grande" href="' + LS.esc(href) + '">' + LS.esc(txt) + '</a>';
    return '<div class="area-acesso-moldura">' + LS.mensagemHTML({
      titulo, texto, botao: false, tela: true,
      acoesHTML: '<div class="area-acesso-acoes">' + (acao ? bt(acao, criarConta ? 'verm' : 'verm area-acesso-voltar') : '') +
        (criarConta ? '<button type="button" class="btn azul grande" data-act="escolher-cadastro" aria-haspopup="dialog">Criar conta</button>' : '') +
        '<a class="btn contorno area-acesso-voltar" href="' + LS.esc(LS.raiz + 'index.html') + '">← Voltar para a home</a></div>',
      rodape: { esquerda: 'REDE LOVE SALE', direita: 'CAPTAÇÃO DE IMÓVEIS' }
    }) + '</div>';
  }
  const ADM_CAPTACOES = LS.raiz + 'app/dashboard/lojas/index.html#/adm/1';
  const TROCAR = '\n\nNa prévia, o botão "Quem sou eu" troca de conta sem senha.';

  // Por que esta conta não pode captar. '' quando pode.
  function bloqueio(eu) {
    if (eu?.captar) return '';
    if (!eu) {
      return cartao({
        titulo: 'Entre para captar imóveis', criarConta: true, acao: ['Entrar', LS.raiz + 'app/login/index.html'],
        texto: 'A captação de imóveis é para corretores e líderes de venda da Rede Love Sale. Entre com a sua conta para continuar.' + TROCAR
      });
    }
    if (eu.adm) {
      return cartao({
        titulo: 'A ADM acompanha as captações', acao: ['Ver as captações', ADM_CAPTACOES],
        texto: 'Quem capta o imóvel é o corretor ou o líder de vendas. A ADM vê e corrige todas as captações pelas grades.' + TROCAR
      });
    }
    if (ehCaptador(eu)) {
      return cartao({
        titulo: 'Seu cadastro ainda não libera a captação', acao: ['Ver meu cadastro', LS.raiz + eu.caminho],
        texto: 'Para captar imóveis, o seu cadastro de ' + eu.papel.toLowerCase() + ' precisa estar aprovado e ativo na rede.' + TROCAR
      });
    }
    return cartao({
      titulo: 'Captação só para corretores e líderes', acao: ['Minha área de trabalho', LS.raiz + 'app/area-trabalho/index.html'],
      texto: 'Você está como ' + eu.papel + '. A captação de imóveis é para corretores e líderes de venda da Rede Love Sale.' + TROCAR
    });
  }

  // Outra aba entrou ou saiu de uma conta, ou o navegador voltou para esta página guardada.
  function observar(fn) {
    LS.auth.observar(fn);
    LS.contaCadastro.observar(fn);
    window.addEventListener('pageshow', ev => ev.persisted && fn());
  }

  LS.acao('escolher-cadastro', () => LS.escolherCadastro?.());
  LS.captacao = Object.freeze({ conta, ehCaptador, cartao, bloqueio, observar });
})();
