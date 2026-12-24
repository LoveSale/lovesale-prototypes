/* Quem pode captar imóvel (protótipo): lê a conta deste navegador, a mesma do Login e do botão "Quem sou eu".
   Usado por Captar Imóvel e pelos cadastros de imóveis (Lojas Comerciais, Terrenos,
   Apartamentos, Galpões, Casas, Salas Comerciais e Sítios e Chácaras). Regra do kit: captação é de corretores e líderes de venda; a ADM acompanha.
   Vale só no protótipo: no sistema real a permissão vem do backend.
   Depende de lib/modulos.js, lib/kit/ls-base.js, lib/auth/sessao.js e lib/auth/contas-cadastro.js. */
(() => {
  'use strict';

  const LS = window.LS;
  if (!LS?.auth || !LS.contaCadastro) return;

  // Situações do cadastro que liberam a captação em cada role.
  const LIBERA = Object.freeze({ corretores: ['ativo'], lideres: ['verificado', 'ativo'] });
  const TIPO = Object.freeze({ corretores: 'corretor', lideres: 'lider', proprietario: 'proprietario' });

  // null = visitante. tipo: 'adm' | 'corretor' | 'lider' | 'proprietario' | 'outro'. captar: pode criar e editar as próprias captações.
  function conta() {
    const adm = LS.auth.atual();
    if (adm) return { tipo: 'adm', adm: true, captar: false, id: '', nome: adm.nome, papel: 'SuperADM' };
    const c = LS.contaCadastro.atual();
    if (!c) return null;
    const registro = c.reg ? LS.store(c.ns).ler('cadastros', []).find(r => r.id === c.reg) : null;
    return {
      tipo: TIPO[c.modulo] || 'outro', adm: false, captar: !!registro && !!LIBERA[c.modulo]?.includes(registro.status),
      id: c.reg, email: c.email || '', nome: c.nome, papel: c.papel, rotulo: c.rotulo, caminho: c.caminho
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

  // Por onde a pessoa entrou na captação nesta aba: 'home' ou o código da lista de Minhas captações ('' = não se sabe).
  // Quem entrou pela Home volta para a Home; os outros voltam para Minhas captações.
  const CHAVE_ENTRADA = 'lovesale_captacao_entrada';
  let entrou = '';
  try { entrou = sessionStorage.getItem(CHAVE_ENTRADA) || ''; } catch { /* sem armazenamento: vale só enquanto a página estiver aberta */ }
  const entrada = () => entrou;
  function marcarEntrada(v) {
    entrou = v;
    try { sessionStorage.setItem(CHAVE_ENTRADA, v); } catch { /* idem */ }
  }
  const HOME = LS.raiz + 'index.html';
  const daLista = v => TIPOS.some(([codigo]) => codigo === v);
  // Endereço da escolha do tipo; "de" diz para qual lista o Voltar dela leva.
  const escolha = (de = entrou) => LS.raiz + 'app/captar-imovel/index.html' + (daLista(de) ? '?de=' + de : '');

  // Cada tipo de imóvel tem a própria lista: acima dela, os atalhos levam às captações dos outros tipos (corretor, líder e ADM).
  // A mesma linha traz o "Nova captação", que leva à escolha do tipo (Captar Imóvel).
  const TIPOS = [['casas', 'Casas'], ['apartamentos', 'Apartamentos'], ['lojas', 'Lojas comerciais'], ['galpoes', 'Galpões'],
    ['salas', 'Salas comerciais'], ['terrenos', 'Terrenos'], ['sitios', 'Sítios e chácaras']];
  // Tipos em que o proprietário autoriza a venda: só neles existe o grid Meus imóveis à venda.
  const COM_AUTORIZACAO = ['casas', 'salas', 'terrenos', 'sitios'];
  window.addEventListener('ls:render', ev => {
    const tela = String(ev.detail?.id || '');
    const lista = document.querySelector('#app .conteudo.lj-captacoes > .col-main');
    if (!lista || !/^(inicio|adm-\d+)$/.test(tela)) return;
    const destino = tela === 'inicio' ? '#/' : '#/adm/1';
    const aqui = document.body.dataset.testes;
    const eu = conta();
    const tipos = eu?.tipo === 'proprietario' ? TIPOS.filter(([codigo]) => COM_AUTORIZACAO.includes(codigo)) : TIPOS;
    const nova = tela === 'inicio' && eu?.captar
      ? '<a class="btn verm" data-balao="nova-captacao" href="' + LS.esc(escolha(aqui)) + '">+ Nova captação</a>' : '';
    lista.insertAdjacentHTML('afterbegin', '<div class="lj-topo-lista"><nav class="lj-ferramentas" aria-label="Captações por tipo de imóvel">' +
      tipos.map(([codigo, nome]) =>
      '<a class="btn mini ' + (codigo === aqui ? 'azul" aria-current="page' : 'contorno') + '" data-balao="captacoes-' + codigo + '" href="' +
      LS.esc(LS.raiz + 'app/dashboard/' + codigo + '/index.html' + destino) + '">' + nome + '</a>').join('') + '</nav>' + nova + '</div>');
  });

  // Botão Preencher (prototipo/): completa só o que falta ou está inválido em d. O que a pessoa digitou fica.
  // valores: dados fictícios do cadastro. campos(d): os campos à mostra. Devolve se algo mudou.
  const PADRAO = ['texto', 'bool', 'aceite', 'chips', 'select', 'checks', 'multi', 'area', 'email'];
  const semValor = v => LS.vazio(v) || (typeof v === 'object' && !Object.keys(v).length);
  function completar(d, valores, campos) {
    const C = LS.campos;
    const falta = (f, id) => (f ? C.precisaPreencher(f, d) || semValor(d[id]) : semValor(d[id]));
    let mudou = false;
    for (const [id, v] of Object.entries(valores)) {
      if (!falta(campos(d).find(f => f.id === id), id) || semValor(v)) continue;
      d[id] = v;
      mudou = true;
    }
    // Obrigatórios que só aparecem por uma resposta da pessoa (ex.: segundo proprietário). Uma resposta pode abrir outro campo.
    for (let volta = 0; volta < 3; volta++) {
      for (const f of campos(d)) {
        if (!C.obrig(f) || f.travado || !C.visivel(f, d) || !falta(f, f.id) || !PADRAO.includes(f.tipo || 'texto')) continue;
        const [, dono, resto] = /^p(\d+)_(.+)$/.exec(f.id) || [];
        const mask = C.mascaraDe(f, d);
        const antes = d[f.id];
        d[f.id] = ['cpf', 'doc'].includes(mask) ? LS.mascara('cpf', LS.cpfTeste(9000 + (+dono || 0) + (/conj/.test(f.id) ? 50 : 0)))
          : mask === 'tel' ? '(13) 90000-0101'
            : dono && resto === 'nome' ? 'Pessoa Exemplo ' + 'ABCDEFGHIJ'[+dono - 1] + ' (fictício)'
              : (dono && valores['p1_' + resto] && resto !== 'email' && valores['p1_' + resto]) || C.valorPadrao(f, d);
        if (C.precisaPreencher(f, d)) d[f.id] = antes;
        else mudou = true;
      }
    }
    return mudou;
  }

  LS.acao('escolher-cadastro', () => LS.escolherCadastro?.());
  LS.captacao = Object.freeze({ conta, ehCaptador, cartao, bloqueio, observar, entrada, marcarEntrada, daLista, escolha, completar, HOME });
})();
