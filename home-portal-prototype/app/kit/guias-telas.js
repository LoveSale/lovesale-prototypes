/* Design Kit · guias de montagem de tela (23/12/2026).
   Cinco guias: tela do usuário (por role), tela da ADM, corrigir módulo pronto, botões utilitários e como criar e catalogar uma peça nova.
   Cada um abre em ?secao=<id> e tem cartão em Guias do Armando. Os exemplos seguem o starter-modulo/.
   Mudou uma função do kit citada aqui? tests/guias-telas.test.cjs avisa. */
window.GuiasTelas = (() => {
  'use strict';

  const esc = LS.esc;

  const codigo = texto => '<code class="vt-uso" data-act="vt-copiar" title="Clique para copiar">' + esc(texto) + '</code>';
  const passo = (n, titulo, texto, exemplo) => '<div class="vt-peca"><small>Passo ' + n + ' · ' + titulo + '</small><p class="mp">' + texto + '</p>' +
    (exemplo ? codigo(exemplo) : '') + '</div>';
  const passos = lista => '<div class="vt-pecas sep-topo">' + lista.map((p, i) => passo(i + 1, ...p)).join('') + '</div>';
  const tabela = (colunas, linhas) => '<div class="tabwrap sep-topo"><table class="gadv"><thead><tr>' + colunas.map(c => '<th>' + c + '</th>').join('') +
    '</tr></thead><tbody>' + linhas.map(l => '<tr>' + l.map(c => '<td>' + c + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>';
  const c = texto => '<code>' + esc(texto) + '</code>';
  const botoes = lista => '<div class="vt-linha sep-topo">' + lista.map(([href, txt]) => '<a class="btn contorno" href="' + href + '">' + txt + '</a>').join('') + '</div>';

  const TELA_USUARIO = `const pagina = (cabecalho, miolo) => '<div class="principal cheia">' + cabecalho + miolo + '</div>';
const colMain = html => '<main class="conteudo"><div class="col-main conteudo-centro">' + html + '</div></main>';

function telaVerCadastro(r) {
  const status = D.STATUS[r.status];
  return pagina(
    topo('Meu cadastro', 'Início · Área de trabalho · Meu cadastro', 'area'),
    colMain(UI.statusbox(status.txt, status.cor) +
      UI.fichaCadastro({ codigo: r.id, corpo: UI.blocosFicha(D.etapas, r.d), atalhos: D.ATALHOS, etapas: D.etapas })));
}`;

  const TELA_ADM = `const MOD = LS.modulos.obter('<codigo>');
const P = MOD.sigla.toLowerCase() + '-';

ADM.registrar({
  ...MOD,
  icone: 'pessoa',
  lembrete,
  existe: id => !!API.obter(id),
  linha: () => ADM.resumoCadastro(API),
  rotas(rota) {
    if (!rota) return [P + 'grid', MOD.nome, grade('')];
    if (Object.hasOwn(ADM.gruposCadastro, rota)) return [P + 'grid', MOD.nome, grade(rota)];
    const f = /^ficha\\/([A-Z]+-\\d+)$/.exec(rota);
    if (f && API.obter(f[1])) return [P + 'ficha', 'ADM · Ficha', ficha(API.obter(f[1]))];
    return null;
  }
});`;

  const GUIAS = [
    {
      id: 'montar-tela-usuario',
      nome: 'Montar a tela do usuário',
      trilha: 'Como montar a visão de cada role',
      acesso: 'Onde fica cada arquivo, qual peça usar em cada tela e como ligar os botões na visão da role.',
      titulo: 'Montar a tela do usuário, em qualquer role',
      desc: 'Todas as roles usam as mesmas telas, na mesma ordem. O que muda de uma role para outra são os dados: etapas, campos, status, mensagens e regras. ' +
        'Se o Armando mandou um PDF, tire dele os campos, os textos e as regras. O desenho é sempre o do Design Kit, mesmo que o PDF mostre outro.',
      html: () => tabela(['Tela', 'Endereço', 'Peça do kit'], [
        ['Convite', c('#/'), c('LS.convite.entrada') + ' + ' + c('LS.ui.boasVindas')],
        ['Criar conta e entrar', c('#/criar-conta') + ' · ' + c('#/entrar'), c('LS.ui.criarConta') + ' · ' + c('LS.ui.entrar')],
        ['Etapa do cadastro', c('#/cadastro/<etapa>'), c('LS.ui.progresso') + ' (só as bolinhas, para consulta: ' + c('semBarra: true') + ') + ' + c('LS.ui.formEtapa') + ' + ' + c('LS.campos.secao')],
        ['Resumo e envio', c('#/resumo'), c('LS.ui.resumoTitulo') + ' + ' + c('LS.ui.resumoBloco') + ' + ' + c('LS.ui.resumoEnvio')],
        ['Área de trabalho', c('#/area'), c('LS.ui.areaTrabalho')],
        ['Meu cadastro', c('#/ver-cadastro'), c('LS.ui.fichaCadastro') + ' + ' + c('LS.ui.blocosFicha')],
        ['Correção', c('#/correcao'), c('LS.ui.correcaoFocada') + ' + ' + c('LS.ui.correcaoResumo')],
        ['Mensagens e Suporte', c('#/todas-mensagens') + ' · ' + c('#/suporte'), c('LS.ui.mensagensDaRole')]
      ]) + passos([
        ['Crie a role pelo gerador', 'Ele copia o módulo modelo, registra a role em <b>lib/modulos.js</b> e liga a ADM. Rode primeiro com <b>--simular</b> para ver o plano.',
          'node scripts/criar-modulo.mjs --codigo <codigo> --nome "<Nome>" --sigla <SIGLA> --simular'],
        ['Descreva a role em dados.js', 'Em <b>components/dashboard/&lt;codigo&gt;/dados.js</b> ficam as etapas, os campos, os status, as mensagens e o tutorial. ' +
          'A primeira etapa é sempre o cadastro básico do kit. Você declara o campo e o kit desenha.',
          "const etapas = [\n  LS.cadastroBasico.etapa({ modulo: '<codigo>' }),\n  {\n    slug: 'atuacao',\n    nome: 'Atuação',\n    titulo: 'Atuação e documento',\n    secoes: [{\n" +
          "      titulo: 'PARTE 1 · ONDE ATENDE',\n      campos: [{ id: 'uf', l: 'Estado', tipo: 'select', opcoes: ['SP', 'RJ'] }]\n    }]\n  }\n];"],
        ['Escreva as regras fora da tela', 'Validação em <b>lib/validation/&lt;codigo&gt;.js</b>. Tudo o que muda um cadastro fica em <b>lib/api/&lt;codigo&gt;.js</b>, dentro de <b>acoes</b>.',
          "acoes.enviarCadastro(d)   // devolve { ok: true, cadastro } ou { ok: false, erro }"],
        ['Monte a tela juntando peças', 'Em <b>app.js</b>, toda tela é cabeçalho + conteúdo. As funções do kit devolvem o HTML pronto. No módulo modelo, <b>UI</b> é <b>LS.ui</b> e <b>topo</b> usa <b>LS.ui.topo</b> com o menu da conta.',
          TELA_USUARIO],
        ['Ligue os botões', 'O botão leva <b>data-act</b> e a ação é registrada uma vez com <b>LS.acao</b>. Nunca use onclick. Para trocar de tela, use <b>LS.ir</b>; para redesenhar, <b>LS.render</b>.',
          "LS.acao('enviar-cadastro', () => {\n  const res = API.acoes.enviarCadastro(R.d);\n  if (!res.ok) {\n    LS.toast(res.erro);\n    return;\n  }\n  LS.ir('area');\n});"],
        ['Escreva o tutorial da tela', 'O coração do topo explica a tela aberta. Acrescente a tela nova em <b>TELAS</b>, em <b>lib/kit/ls-tutoriais.js</b>, com o id que <b>LS.app.tela()</b> devolve. ' +
          'Nas etapas do cadastro vale o <b>D.TUTORIAL</b> do módulo. Tela sem texto abre o tutorial em branco.',
          "'minha-tela': [\n  { titulo: 'Para que serve', itens: ['Uma frase curta.'] },\n  { titulo: 'Como usar', itens: ['O primeiro passo.', 'O segundo passo.'] }\n]"],
        ['Mostre só o que é da role', 'A pessoa vê só o próprio cadastro e as próprias mensagens. O número do cadastro na sessão diz quem ela é. Botão que ela ainda não pode usar explica o motivo no clique.', ''],
        ['Crie a conta demo e confira', 'Deixe um cadastro completo na semente e acrescente a role em <b>PAPEIS</b>, em <b>prototipo/contas-demo.js</b>. Entre por <b>Quem sou eu</b> e passe por todas as telas no computador (1280, 1440 e 1920). Celular só quando o Armando pedir.', '']
      ]) + botoes([['../../starter-modulo/index.html', 'Abrir o módulo modelo'], ['index.html?secao=cadastro-basico', 'Cadastro básico'], ['index.html?secao=montar-tela-adm', 'Montar a tela da ADM']])
    },
    {
      id: 'montar-tela-adm',
      nome: 'Montar a tela da ADM',
      trilha: 'Como montar o módulo no Dashboard ADM',
      acesso: 'GRID, ficha, conferência de documentos e ações da role dentro do Dashboard ADM.',
      titulo: 'Montar a tela da role no Dashboard ADM',
      desc: 'A ADM tem uma página só, dividida por todos os módulos. O seu arquivo é <b>dashboard-adm/modulos/&lt;codigo&gt;.js</b>: ele desenha e chama as regras, mas não guarda regra nenhuma.',
      html: () => tabela(['Parte da tela', 'Peça do kit', 'O que você informa'], [
        ['Moldura, trilha e Voltar', c('ADM.shell') + ' + ' + c('ADM.trilha'), 'O módulo e o nome da página'],
        ['Menu do módulo na lateral', c('ADM.shell({ menu })'), 'Só para módulo com várias telas na ADM: título, telas e a que está aberta'],
        ['Quadro em Cadastros', c('ADM.registrar') + ' + ' + c('ADM.resumoCadastro'), 'Ícone, lembrete e rotas'],
        ['GRID com busca e abas', c('ADM.grade'), 'Colunas, abas e linhas'],
        ['Quem ainda preenche', c('ADM.preenchendo'), 'O código do módulo'],
        ['Código, nome e situação', c('ADM.codNome') + ' · ' + c('ADM.cel') + ' · ' + c('LS.ui.selo'), 'Os dados da linha'],
        ['Botões de ação', c('ADM.gbGrade'), 'Ícone, texto, ação, feito e motivo'],
        ['Ficha', c('ADM.ficha'), 'Etapas, documentos e histórico'],
        ['Conferir documentos', c('ADM.conferirDocs'), 'A lista de documentos'],
        ['WhatsApp', c('ADM.zap'), 'Nome, telefone e código']
      ]) + passos([
        ['Registre o módulo', 'As rotas devolvem <b>[id, nome, html]</b>. O GRID abre em #/&lt;codigo&gt; e a ficha em #/&lt;codigo&gt;/ficha/&lt;protocolo&gt;.', TELA_ADM],
        ['Monte as ações da linha', 'As mesmas ações, na mesma ordem, em todas as linhas: Abrir, Zap, Aprovar, Pedir ajuste, Recusar e Histórico. Conferir docs fica na ficha. ' +
          'Não esconda nem deixe cinza: informe o <b>motivo</b> e o clique explica. O que não couber vai sozinho para <b>Mais...</b>.',
          "ADM.gbGrade({\n  ico: '✅',\n  txt: 'Aprovar',\n  act: P + 'aprovar',\n  id: r.id,\n  feito: API.feito.aprovar(r),\n  motivo: API.bloqueio.aprovar(r)\n})"],
        ['Entregue as linhas ao GRID', 'Poucas colunas, com até duas linhas de texto por célula. A coluna de ações é sempre a última.',
          "ADM.grade({ titulo: MOD.nome, busca, buscaPh: 'Buscar por nome, código ou CPF', navegacao: abas, colunas: ['Cadastro', 'Status', 'Ações'], linhas })"],
        ['Ligue a ação à regra', 'Toda ação leva o prefixo da sigla (ex.: <b>vis-aprovar</b>), porque os módulos dividem a página. O que não se desfaz pede confirmação. Recusar e pedir ajuste sempre pedem o motivo.',
          "LS.acao(P + 'aprovar', el => LS.confirmar({\n  titulo: 'Aprovar cadastro',\n  texto: 'Aprovar o cadastro ' + el.dataset.id + '?',\n  sim: 'Aprovar',\n  cls: 'verde',\n" +
          "  fn: () => {\n    const res = API.acoes.aprovar(el.dataset.id);\n    LS.toast(res.ok ? 'Cadastro aprovado.' : res.erro);\n    if (res.ok) LS.render();\n    return res.ok;\n  }\n}));"],
        ['Avise a ADM do que está parado', 'O lembrete lista os cadastros que esperam a ADM e some quando não há nenhum.',
          "const lembrete = () => API.lembrarAdm('ADM', API.lista().filter(API.aguardaAdm).map(r => r.id + ' · conferir o documento'));"],
        ['Módulo que só existe na ADM', 'Sem cadastro público (ex.: Colaboradores da Rede), ele entra em <b>internos</b>, no <b>lib/modulos.js</b>, e não em <b>lista</b>. Assim fica fora do Cadastre-se, do login e dos convites. ' +
          'Preencher e Reiniciar se ligam no registro, com <b>utilitarios</b>. O modelo completo é <b>dashboard-adm/modulos/colaboradores.js</b>.',
          "ADM.registrar({\n  ...MOD,\n  // icone, lembrete, existe, linha e rotas\n  utilitarios: {\n    podePreencher: () => estaNoFormulario(),\n    preencher,\n    reiniciar,\n    textoReiniciar: () => 'Voltar os dados de exemplo?'\n  }\n});"],
        ['Gere os scripts da ADM e confira', 'Não edite à mão o bloco de scripts em <b>dashboard-adm/index.html</b>. Confira as abas, a ficha, o Mais... da última linha e as larguras 1280, 1440 e 1920.',
          'npm run modulos:adm']
      ]) + botoes([['index.html?secao=menu-adm', 'MENU ADM'], ['index.html?secao=grade', 'Botões do GRID'], ['index.html?secao=grid-adm', 'Ver as peças da ADM']])
    },
    {
      id: 'corrigir-modulo',
      nome: 'Corrigir um módulo que já existe',
      trilha: 'Como trazer para o padrão um módulo feito fora do Design Kit',
      acesso: 'Para quem já começou ou terminou fora do padrão: como achar os erros e trocar peça por peça, sem perder o que funciona.',
      titulo: 'Corrigir um módulo que já existe',
      desc: 'Não refaça do zero e não troque só as cores. Troque uma peça de cada vez pela do Design Kit e mantenha os textos, as regras e os dados que já funcionam.',
      html: () => passos([
        ['Guarde como está', 'Tire uma imagem de cada tela e anote o que ela faz: botões, mensagens, bloqueios e o que fica salvo. É com isso que você confere no final.', ''],
        ['Liste os erros, sem mudar nada', 'O comando só lê. Ele aceita o nome do módulo ou qualquer pasta, até de outro projeto. Anote o total de erros. <b>ERRO</b> está fora do padrão; <b>AVISO</b> precisa ser olhado.',
          'npm run conferir -- <codigo>\nnpm run conferir -- app/adm/<pasta> --tudo'],
        ['Carregue o Design Kit', 'Ponha <b>styles/kit/kit.css</b> e os scripts do kit na página, na ordem do guia <b>Como usar uma peça</b>. Até terminar a troca, o CSS antigo vem antes do kit.', ''],
        ['Troque na ordem da tabela', 'Uma peça de cada vez, de cima para baixo. Abra a tela depois de cada troca. Se a peça não existe no Design Kit, siga o guia de peça nova.', ''],
        ['Tire as regras da tela', 'Se a tela decide quem pode aprovar ou muda um cadastro, leve essa parte para <b>API.acoes</b> e <b>API.bloqueio</b>. A regra continua igual; só muda de lugar.', ''],
        ['Apague o que sobrou', 'Depois da troca, apague o CSS e as funções antigas que ninguém mais usa. Não apague tela, botão ou texto sem avisar o responsável pelo projeto.', ''],
        ['Confira de novo', 'Módulo novo termina com 0 erros. Em módulo antigo, o total nunca pode aumentar, e cada entrega corrige uma parte. Depois compare com as imagens do começo e com o Design Kit: o comando não vê desenho.',
          'npm run conferir -- <codigo>\nnpm test\nnpm run verify:all']
      ]) + '<h3>O que trocar, nesta ordem</h3>' + tabela(['O que está errado', 'Troque por'], [
        ['Cores e letras escritas no CSS', c('var(--ls-...)') + ', de ' + c('styles/kit/tokens.css')],
        ['Cabeçalho e Voltar próprios', c('LS.ui.topo')],
        ['Botões, selos e avisos próprios', 'As classes ' + c('.btn') + ' e ' + c('LS.ui.selo')],
        ['Pop-up, ' + c('alert') + ' e ' + c('confirm'), c('LS.modal') + ', ' + c('LS.toast') + ' e ' + c('LS.confirmar')],
        ['Campos e formulário próprios', c('LS.campos.secao') + ' e ' + c('LS.ui.formEtapa')],
        ['Tabela da ADM', c('ADM.grade') + ' e ' + c('ADM.gbGrade')],
        ['Ficha da ADM', c('ADM.ficha')],
        ['Mensagens e carta próprias', c('LS.mensagem') + ' e ' + c('LS.ui.mensagensDaRole')]
      ]) + botoes([['index.html?secao=como-usar', 'Como usar uma peça'], ['index.html?secao=peca-nova', 'Criar uma peça nova'], ['index.html?secao=regras', 'Regras do design']])
    },
    {
      id: 'usar-utilitarios',
      nome: 'Usar os botões utilitários',
      trilha: 'Preencher, Reiniciar, Quem sou eu, Testes e Editar balões no seu módulo',
      acesso: 'Como ligar Preencher, Reiniciar, Quem sou eu, Testes e Editar balões no seu módulo.',
      titulo: 'Usar os botões utilitários no seu módulo',
      desc: 'Os cinco são obrigatórios em todo módulo, feito por você ou pelo seu Claude. O módulo criado pelo gerador já vem com eles ligados: você só ajusta os dados fictícios e cria a conta demo e a área dos balões. Em página feita à mão, siga todos os passos.',
      html: () => tabela(['Botão', 'Como se usa', 'Onde aparece'], [
        ['<b>Preencher</b>', 'Clique para completar a parte atual com dados fictícios. O que já foi digitado fica como está', 'No cadastro: criar conta, etapas, resumo e correção'],
        ['<b>Reiniciar</b>', 'Clique e confirme para voltar ao convite e testar outro cadastro. O que já foi enviado continua na ADM', 'Ao criar a conta e depois de entrar no módulo'],
        ['<b>Quem sou eu</b>', 'Clique e escolha a role para entrar na conta demo dela, sem senha. A ADM abre o Dashboard ADM; as outras abrem a Home', 'Sempre, em todas as telas. Nunca esconda nem cubra'],
        ['<b>Testes</b>', 'Clique para criar um teste da tela, ver os testes dela ou abrir a página de testes', 'Em todas as telas'],
        ['<b>Editar balões</b>', 'Abra Testes → Editar balões, clique em um botão da tela, escreva o texto e salve. Para os botões de dentro do "Mais...", clique nele e depois na ação. Termine em "Sair da edição"', 'No menu Testes, enquanto os balões não estão travados']
      ]) + tabela(['Botão', 'O que o módulo precisa ter'], [
        ['<b>Preencher</b>', c('LS.app.podePreencher') + ' e ' + c('LS.app.preencher') + ', no app.js'],
        ['<b>Reiniciar</b>', c('LS.app.podeReiniciar') + ' e ' + c('LS.app.reiniciar') + ', no app.js. Em módulo que só existe na ADM, ' + c('utilitarios') + ' no ' + c('ADM.registrar')],
        ['<b>Quem sou eu</b>', 'A role em ' + c('PAPEIS') + ' (' + c('prototipo/contas-demo.js') + '). O botão vem junto com o Testes, sem outro script'],
        ['<b>Testes</b>', c('data-testes') + ' no body e os scripts de testes'],
        ['<b>Editar balões</b>', 'A área em ' + c('lib/baloes-textos.js') + ', com ' + c('travado: false')]
      ]) + passos([
        ['Carregue os arquivos', 'Os estilos entram depois do kit. O prototipo.js entra depois dos scripts do kit e antes do app.js. Os outros entram depois do app.js, nesta ordem.',
          '<link rel="stylesheet" href="../../../prototipo/testes.css">\n<link rel="stylesheet" href="../../../prototipo/prototipo.css">\n\n<body data-testes="<codigo>">\n\n' +
          '<!-- depois do kit, antes do app.js -->\n' +
          ['lib/baloes-textos.js', 'lib/kit/ls-baloes.js', 'prototipo/prototipo.js'].map(a => '<script src="../../../' + a + '"><\/script>').join('\n') +
          '\n\n<!-- depois do app.js -->\n' +
          ['versoes-testes', 'dados-testes', 'sincronia-testes', 'sincronia-cadastros', 'edicao-testes', 'edicao-baloes', 'botao-testes']
            .map(a => '<script src="../../../prototipo/' + a + '.js"><\/script>').join('\n')],
        ['Ligue Preencher e Reiniciar', 'No <b>app.js</b>, diga em quais telas eles aparecem e o que fazem. O Preencher só aparece quando <b>podeReiniciar</b> também é verdadeiro.',
          "LS.app = {\n  // render, tela e modulo do seu módulo\n  podeReiniciar: () => !!sessao().email || LS.rota() === 'criar-conta',\n  podePreencher: () => {\n    const tela = LS.app.tela().id;\n" +
          "    return tela === 'criar-conta' || tela === 'correcao' || tela.startsWith('cadastro-') || (tela === 'resumo' && !meu());\n  },\n  preencher,\n  reiniciar() {\n    gravarSessao({});\n    R = vazio();\n    salvarR();\n    LS.ir('');\n  }\n};"],
        ['Escreva o Preencher', 'Um dado fictício para cada campo obrigatório. Ele completa só o que falta: <b>LS.campos.precisaPreencher</b> diz se o campo ainda precisa. O CPF é de teste e não pode repetir. ' +
          'O modelo completo está em <b>starter-modulo/components/dashboard/exemplo/app.js</b>.',
          "for (const campo of V.campos(R.etapa)) {\n  if (!C.visivel(campo, d) || campo.travado || campo.req === false || !C.precisaPreencher(campo, d)) continue;\n  d[campo.id] = campo.tipo === 'aceite' ? true : ficticios[campo.id];\n}\nsalvarR();\nLS.render();"],
        ['Crie a conta demo', 'Sem ela, a role não aparece em <b>Quem sou eu</b>. Aponte para o cadastro mais completo da semente.',
          "{ codigo: '<codigo>', nome: 'Minha role', ico: '🏷️', demo: '<SIGLA>-0001', sub: 'Ativo, com o perfil completo' }"],
        ['Ligue o Editar balões', 'Crie a área em <b>lib/baloes-textos.js</b> com o mesmo nome de <b>data-testes</b>, copiando a estrutura de uma área que já existe. A chave de cada texto é o <b>data-act</b> do botão. ' +
          'Se dois botões usam o mesmo <b>data-act</b> e precisam de textos diferentes, dê um nome próprio com <b>data-balao</b>. ' +
          'Depois o gestor clica em <b>Testes → Editar balões</b>, escolhe o botão e escreve o texto.',
          '// lib/baloes-textos.js, dentro de areas\n"<codigo>": {\n  "travado": false,\n  "textos": {\n    "g-mais": "Mostra os outros botões desta linha.",\n    "<data-act do botão>": "O que este botão faz."\n  }\n}\n\n<button type="button" class="btn azul" data-act="salvar" data-balao="salvar-endereco">Salvar</button>'],
        ['Trave os balões quando o gestor aprovar', 'O comando traz os textos do site para o código e tira Editar balões do menu daquela área.', 'npm run baloes:travar -- <codigo>'],
        ['Confira', 'Na área de trabalho aparecem Testes, Quem sou eu e Reiniciar. Numa etapa do cadastro aparecem os quatro, com o Preencher. Na ADM aparecem Testes e Quem sou eu. Em todas, o menu Testes tem Editar balões. ' +
          'O <b>npm test</b> falha se o módulo não carregar os botões.', '']
      ]) + botoes([['index.html?secao=utilitarios', 'Ver os botões'], ['index.html?secao=testes', 'Botão de Testes'], ['index.html?secao=contas-demo', 'Contas demo'], ['index.html?secao=baloes', 'Balões dos botões']])
    },
    {
      id: 'peca-nova',
      nome: 'Criar e catalogar uma peça nova',
      trilha: 'O que fazer quando a peça não existe no Design Kit',
      acesso: 'Quando criar, onde pôr o código e como cadastrar a peça nova no Design Kit.',
      titulo: 'Criar e catalogar uma peça nova',
      desc: 'Peça nova é exceção. Se ela vai ser usada em mais de um lugar, só está pronta quando aparece no Design Kit.',
      html: () => tabela(['Situação', 'O que fazer'], [
        ['A peça existe', 'Use como está.'],
        ['Existe parecida, só muda o texto ou a cor', 'Use a peça com as opções dela. Não faça uma cópia.'],
        ['Falta uma opção na peça', 'Acrescente a opção na peça do kit, sem mudar quem já usa.'],
        ['Não existe', 'Mostre o desenho ao responsável pelo Design Kit. Com o OK, siga os passos abaixo.']
      ]) + passos([
        ['Procure antes', 'Use a busca da primeira página do Design Kit e a lista <b>Funções de apoio</b>. Procure também pelo nome em <b>lib/kit/</b> e <b>styles/kit/</b>.', ''],
        ['Escreva o estilo', 'Em <b>styles/kit/componentes/&lt;peca&gt;.css</b>, com uma linha de import em <b>styles/kit/kit.css</b>. Cor, letra, canto e sombra só por <b>--ls-*</b>. ' +
          'O nome da classe é novo e em português: classe do kit nunca muda de nome.',
          "/* Love Sale · Design Kit · Cartão de vantagem. Usado em: <módulos>. */\n.cartao-vantagem {\n  padding: 16px;\n  border: 1px solid var(--ls-borda);\n  border-radius: var(--ls-raio-m);\n  color: var(--ls-azul);\n}"],
        ['Escreva a função', 'Peça do usuário: <b>lib/kit/ls-cadastro.js</b>. Campo de formulário: <b>lib/kit/ls-campos.js</b>. Peça só da ADM: <b>dashboard-adm/componentes-adm.js</b>. ' +
          'A função recebe dados e devolve o HTML. Todo texto que vem de fora passa por <b>LS.esc</b>. Nada de regra de negócio aqui.',
          "// Cartão de vantagem: título e uma frase.\nUI.cartaoVantagem = ({ titulo, texto }) =>\n  '<article class=\"cartao-vantagem\"><b>' + esc(titulo) + '</b><p>' + esc(texto) + '</p></article>';"],
        ['Mostre no Design Kit', 'Em <b>app/kit/index.html</b>, crie a seção na lista de peças. A amostra chama a função de verdade, com dados fictícios, no tamanho real. O último texto é a linha que o programador copia.',
          "sec('cartao-vantagem', 'Cartão de vantagem',\n  'Uma frase: para que serve e onde usar.',\n  UI.cartaoVantagem({ titulo: 'Exemplo', texto: 'Texto de exemplo.' }),\n  'LS.ui.cartaoVantagem({ titulo, texto })'),"],
        ['Ponha na página certa', 'Em <b>app/kit/paginas.js</b>, acrescente o id em <b>secoes</b> da página que combina. Se a peça criou uma regra, escreva uma frase em <b>regras</b>.',
          "secoes: [['cartas', 'Cartas e mensagens'], ['cartao-vantagem', 'Cartão de vantagem']]"],
        ['Se precisa de passo a passo, crie um guia', 'Peça que o programador só copia não precisa. Se ele tem de ligar algo no módulo, acrescente um item em <b>GUIAS</b> (<b>app/kit/guias-cadastro.js</b>). O cartão em Guias do Armando aparece sozinho.', ''],
        ['Confira', 'O teste do Design Kit falha se a peça ficar sem página ou se um módulo usar função sem explicação. Veja também no navegador, no computador.',
          'node --test tests/paginas-kit.test.cjs tests/padrao-kit.test.cjs\nnpm test\nnpm run verify']
      ]) + '<h3>Outras coisas que também se catalogam</h3>' + tabela(['O que é novo', 'Onde catalogar'], [
        ['Cor, medida ou sombra', c('styles/kit/tokens.css') + ' e a página Cores, letras e medidas. Só se acrescenta.'],
        ['Mensagem do portal', c('LS.mensagensPadrao.catalogar') + ' em dados.js. O número é automático.'],
        ['Termo', c('lib/termos-cadastros.js') + '. O texto é do Jurídico.'],
        ['Explicação de um botão (balão)', c('lib/baloes-textos.js') + ', na área da tela.'],
        ['Imagem ou logo', c('public/assets/') + ' e a lista de Logos e imagens do Design Kit.'],
        ['Role', c('lib/modulos.js') + ' e a conta demo em ' + c('prototipo/contas-demo.js') + '.']
      ]) + botoes([['index.html', 'Procurar uma peça'], ['index.html?secao=funcoes-apoio', 'Funções de apoio'], ['index.html?secao=mensagens-padrao', 'Mensagens com código']])
    }
  ];

  return Object.freeze({
    ids: GUIAS.map(g => g.id),
    titulos: Object.fromEntries(GUIAS.map(g => [g.id, [g.nome, 'Design Kit · ' + g.trilha]])),
    secoes: sec => GUIAS.map(g => sec(g.id, g.titulo, g.desc, g.html())),
    itens: GUIAS.map(({ id, nome, acesso }) => ({ id, nome, acesso }))
  });
})();
