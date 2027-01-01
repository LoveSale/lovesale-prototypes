/* Locatários · dados do cadastro (PDF "Cadastro do locatário", versão de 01/01/2027).
   Duas etapas (P1): as 15 perguntas e os termos de aceite (16), no formulário numerado do kit (LS.campos.secaoNumerada). Rótulos e listas fechadas ficam aqui;
   regras em lib/validation/locatarios.js e lib/api/locatarios.js; grid, ficha e envio do link em grade.js. */
window.LocatariosDados = (() => {
  'use strict';
  const LS = window.LS;
  const F = (id, n, l, tipo = 'texto', extra = {}) => ({ id, n, l: n ? n + ' · ' + l : l, nome: l, tipo, ...extra });

  const CIDADES = ['Bertioga', 'Cananéia', 'Caraguatatuba', 'Cubatão', 'Guarujá', 'Iguape', 'Ilha Comprida', 'Ilhabela', 'Itanhaém', 'Mongaguá',
    'Peruíbe', 'Praia Grande', 'Santos', 'São Sebastião', 'São Vicente', 'Ubatuba'];
  const QUALQUER_BAIRRO = 'Qualquer um';
  const LOJA = 'Loja comercial';
  const bairrosDaCidade = cidade => (cidade ? [QUALQUER_BAIRRO, ...LS.lugares.bairros(cidade).slice().sort((a, b) => a.localeCompare(b, 'pt-BR'))] : []);
  const ANIMAL_OUTRO = 'Outros';
  const GARAGEM_OUTRA = 'Outro';

  // curto: nome na ficha. colunas, textos, grupo e escreve: desenho das opções (ls-campos.js).
  // pai: pergunta que abre ou alimenta este campo. No P7, responder a pergunta em aberto mostra também o que depende dela.
  const CAMPOS = [
    F('nome_completo', 1, 'Nome completo', 'texto', { ph: '' }),
    F('cpf', 2, 'CPF', 'texto', { mask: 'cpf' }),
    F('whatsapp', 3, 'WhatsApp', 'texto', { mask: 'tel' }),
    F('email', 4, 'E-mail', 'email', { travado: true }),
    F('qtd_moradores', 5, 'Quantidade de moradores', 'chips', { opcoes: ['1', '2', '3', '4', '5', 'Mais de 5'], colunas: 6 }),
    F('tem_animais', 6, 'Tem animais de estimação?', 'bool'),
    F('animais', 0, 'Se sim, quais?', 'multi', {
      opcoes: ['Cachorro', 'Gato', ANIMAL_OUTRO], textos: { [ANIMAL_OUTRO]: 'Outros?' }, escreve: { [ANIMAL_OUTRO]: 'animais_outros' }, se: d => d.tem_animais === 'Sim', pai: 'tem_animais'
    }),
    F('animais_outros', 0, 'Quais outros animais?', 'texto', {
      se: d => d.tem_animais === 'Sim' && (d.animais || []).includes(ANIMAL_OUTRO), pai: 'animais', ph: 'Escreva quais são'
    }),
    F('cidade_busca', 7, 'Qual cidade deseja?', 'chips', { opcoes: CIDADES, curto: 'Cidade' }),
    F('bairros_busca', 8, 'Quais bairros deseja?', 'multi', {
      lista: true, item: 'bairro', max: 3, exclusivo: QUALQUER_BAIRRO, colunas: 4, pai: 'cidade_busca', curto: 'Bairros', grupo: d => 'Bairros de ' + d.cidade_busca,
      opcoesDe: d => bairrosDaCidade(d.cidade_busca), dica: 'Os bairros da cidade escolhida aparecem sozinhos, em ordem alfabética. É só clicar: até 3 bairros ou qualquer um.'
    }),
    F('tipo_imovel', 9, 'Tipo de imóvel', 'chips', { opcoes: ['Casa', 'Apartamento', LOJA] }),
    F('dormitorios', 10, 'Dormitórios', 'chips', { opcoes: ['1', '2', '3', '4+'], se: d => d.tipo_imovel !== LOJA }),
    F('tipo_garagem', 11, 'Garagem', 'chips', { opcoes: ['Não preciso', '1 ou mais automóveis', GARAGEM_OUTRA], textos: { [GARAGEM_OUTRA]: 'Outro:' }, escreve: { [GARAGEM_OUTRA]: 'garagem_outro' } }),
    F('garagem_outro', 0, 'Qual garagem?', 'texto', { se: d => d.tipo_garagem === GARAGEM_OUTRA, pai: 'tipo_garagem', ph: 'Escreva em uma linha' }),
    F('mobilias', 12, 'Mobílias', 'chips', { opcoes: ['Sem mobílias', 'Somente com mobílias', 'Tanto faz'] }),
    F('valor_total_max', 13, 'Valor total máximo: aluguel + IPTU + condomínio', 'texto', { mask: 'moeda', curto: 'Valor total máximo' }),
    F('tipo_garantia', 14, 'Tipo de garantia', 'chips', {
      opcoes: ['Fiador com escritura', 'Fiador sem escritura', '3 meses depósito', 'Seguro fiança'], colunas: 2
    }),
    F('renda_bruta', 15, 'Renda bruta total', 'texto', { mask: 'moeda' })
  ];

  // 16 · Termos de aceite. Os textos ficam em termos.js e entram no Controle de Termos pelo kit (LS.termos).
  const aceite = (id, curto, texto) => {
    LS.termos.registrar('locatarios', id, { titulo: texto, texto: () => (window.LocatariosTermos?.[id]?.[1] || []).join('\n\n') });
    return { id, l: texto, nome: curto, tipo: 'aceite', span: 3, abrir: { act: 'loc-termo', v: id }, html: LS.termos.rotulo(texto, 'locatarios', id, { act: 'loc-termo', v: id }) };
  };
  const ACEITES = [
    aceite('aceite_lgpd', 'LGPD', 'Aceito a Lei Geral de Proteção de Dados (LGPD)'),
    aceite('aceite_termos_rede', 'Termos da rede', 'Aceito os termos da rede'),
    aceite('autoriza_consulta_spc', 'Consulta de crédito', 'Autorizo a consulta aos órgãos de crédito dos nomes fornecidos no cadastro para locação')
  ];

  const SECOES = [
    { slug: 'locatario', titulo: '1 · CADASTRO DO LOCATÁRIO', campos: CAMPOS },
    { slug: 'termos', titulo: '2 · TERMOS DE ACEITE', campos: ACEITES, pergunta: { n: 16, nome: 'Aceites' }, nota: 'O sistema grava a data, a hora e o IP de cada aceite.' }
  ];
  // As duas etapas da barra de progresso.
  const etapas = [
    { slug: 'locatario', nome: 'Cadastro', titulo: 'Cadastro do locatário', secoes: [SECOES[0]] },
    { slug: 'termos', nome: 'Termos de aceite', titulo: 'Termos de aceite', secoes: [SECOES[1]] }
  ];

  const ST = Object.freeze({ NOVO: 'NOVO LOCATÁRIO PENDENTE', VERIF: 'EM VERIFICAÇÃO', OK: 'VERIFICADO', FALTA: 'FALTA INFORMAÇÕES' });
  const CORES = { [ST.NOVO]: 'amarelo', [ST.VERIF]: 'azul', [ST.OK]: 'verde', [ST.FALTA]: 'vermelho' };
  const cor = status => CORES[status] || 'cinza';

  // Os 11 botões da ficha (P4), na ordem do PDF. obra: em construção. Balões em lib/baloes-textos.js, pela ação.
  const BOTOES = Object.freeze([
    { act: 'loc-analise', txt: 'Enviar link análise completa aos locatários?' },
    { act: 'loc-imoveis', txt: 'Imóveis compatíveis', obra: true },
    { act: 'loc-pedido-rede', txt: 'Pedido imóvel na rede', obra: true },
    { act: 'loc-correspondente', txt: 'Enviar para correspondente' },
    { act: 'loc-renda', txt: 'Enviar para análise de renda' },
    { act: 'loc-seguro', txt: 'Enviar para seguro fiança', obra: true },
    { act: 'loc-falta', txt: 'Falta informações' },
    { act: 'loc-zap', txt: 'Falar com locatário' },
    { act: 'loc-google', txt: 'Google Contatos', obra: true },
    { act: 'loc-dicas', txt: 'Dicas de atendimento', obra: true },
    { act: 'loc-aprovar', txt: 'Aprovar', obra: true }
  ]);

  // Quem atende o locatário.
  const ATENDE = Object.freeze({ area: 'Corretor de locação da área', rede: 'Corretor da rede', lovesale: 'Rede Love Sale (Armando Ferrari Neto)' });

  const TUTORIAL = [
    { titulo: 'Para que serve', itens: ['Receber o pedido de quem quer alugar um imóvel no litoral de São Paulo.'] },
    { titulo: 'Como funciona', itens: [
      'O corretor ou a ADM envia o link pelo zap. O locatário cria o login e cai direto no cadastro.',
      'O cadastro tem duas etapas: as perguntas e os termos de aceite. Para enviar, bastam o WhatsApp e os três termos de aceite.',
      'Se ficar alguma pergunta em aberto, o sistema pede para completar somente o que falta.'
    ] },
    { titulo: 'O que a equipe faz', itens: [
      'Em Novo locatário, Abrir mostra os dados e os botões de atendimento.',
      'O correspondente devolve o SPC e a análise de renda confere se a renda é de pelo menos 3 vezes o valor máximo.'
    ] }
  ];
  const ATALHOS = Object.freeze([{ ico: '🔑', txt: 'Meu pedido', secao: 'locatario' }, { ico: '📜', txt: 'Termos', secao: 'termos' }]);

  return Object.freeze({ CAMPOS, ACEITES, SECOES, etapas, CIDADES, QUALQUER_BAIRRO, LOJA, bairrosDaCidade, ST, cor, BOTOES, ATENDE, TUTORIAL, ATALHOS });
})();
