/* Fotógrafos · Contrato de Prestação de Serviços e Parceria (Termo 6 do documento "Termos de aceitação · módulo Fotógrafos").
   O texto é montado com os dados do cadastro. O aceite é por clique e fica gravado com versão, texto, usuário, data e hora.
   Valores que a rede ainda não definiu (CNPJ, prazo de aviso, foro) ficam explícitos como "a definir".
   Usa o componente de contrato do kit (.contrato-fot-aviso + .contrato-fot-papel). Os resumos dos outros termos estão em dados.js. */
(() => {
  'use strict';
  const esc = LS.esc,
    VERSAO = '1.1';
  const v = x => String(x ?? '').trim() || 'Não informado';
  const clausulas = (d, versao = VERSAO) => {
    const endereco = [d.logradouro, d.numero, d.complemento, d.bairro, [d.cidade, d.estado].filter(Boolean).join('/'), d.cep && 'CEP ' + d.cep]
      .filter(Boolean)
      .join(', ');
    const precos = window.FotografosPrecos.texto(d);
    return [
      [
        '6.1 Partes',
        'REDE LOVE SALE, CNPJ a definir pela Love Sale, e o fotógrafo ' +
          v(d.nome_completo) +
          ', ' +
          (/CNPJ/.test(d.tipo_pessoa || '') && d.cnpj ? 'CNPJ ' + v(d.cnpj) + ', CPF do responsável ' : 'CPF ') +
          v(d.cpf_cnpj) +
          ', residente em ' +
          v(endereco) +
          '.'
      ],
      [
        '6.2 Objeto',
        'Parceria para a prestação de serviços de ' +
          v((d.servicos || []).join(', ')) +
          ' em imóveis indicados pela rede, com preços de ' +
          v(precos.join('; ')) +
          ' e prazo de entrega de ' +
          v(d.prazo_entrega_dias) +
          '.'
      ],
      [
        '6.3 Autonomia',
        'O fotógrafo atua como profissional autônomo ou empresa, sem vínculo empregatício, societário ou de exclusividade com a rede, definindo seus horários, equipamentos e forma de trabalho.'
      ],
      [
        '6.4 Obrigações do fotógrafo',
        'Cumprir os horários combinados, entregar o material no prazo e na qualidade anunciada, manter equipamentos próprios, recolher seus tributos e manter o cadastro atualizado.'
      ],
      [
        '6.5 Conduta nos imóveis',
        'Tratar com respeito proprietários, moradores e corretores; não retirar objetos; zelar por chaves e acessos; e manter sigilo sobre o imóvel, os moradores e o negócio.'
      ],
      ['6.6 Obrigações da rede', 'Disponibilizar o app, enviar as indicações compatíveis com o cadastro e repassar as informações do serviço solicitado.'],
      ...(versao === VERSAO ? [[
        'Repasse pelas indicações',
        'O fotógrafo repassa à Rede Love Sale 10% do valor bruto cobrado pelos serviços contratados por indicação da rede, em até 3 dias após receber o pagamento do cliente.'
      ]] : []),
      [
        '6.7 Responsabilidade',
        'Danos causados pelo fotógrafo a pessoas, imóveis ou bens durante o serviço são de sua responsabilidade exclusiva, inclusive perante a rede.'
      ],
      ['6.8 Vigência', 'Prazo indeterminado, a partir do aceite e da aprovação do cadastro.'],
      [
        '6.9 Rescisão',
        'Qualquer parte pode encerrar o contrato pelo app, com prazo de aviso a definir pela Love Sale. As obrigações de repasse, proteção da indicação e sigilo continuam válidas após o encerramento.'
      ],
      [
        '6.10 Aceite eletrônico',
        'Este contrato é aceito por clique na tela do app, sem assinatura externa, com registro de usuário, versão ' +
          versao +
          ', data, hora e IP, válido nos termos da MP 2.200-2/2001 e da Lei 14.063/2020.'
      ],
      ['6.11 Foro', 'Fica eleito o foro da comarca a definir pela Love Sale para resolver qualquer questão deste contrato.']
    ];
  };
  const referenciaOficial = () => {
    const ref = window.LS?.termos?.referencia?.('fotografos', 'contrato');
    if (ref?.rotulo) return { codigo: String(ref.codigo || ''), versao: ref.versao, rotulo: ref.rotulo };
    return { codigo: '', versao: VERSAO, rotulo: VERSAO };
  };
  // Dados da tela aberta para os marcadores [fotografo_*] do termo oficial do contrato.
  const dados = d => {
    const endereco = [d.logradouro, d.numero, d.complemento, d.bairro, [d.cidade, d.estado].filter(Boolean).join('/'), d.cep && 'CEP ' + d.cep]
      .filter(Boolean)
      .join(', ');
    const precos = window.FotografosPrecos ? window.FotografosPrecos.texto(d) : [];
    const documento = (/CNPJ/.test(d.tipo_pessoa || '') && d.cnpj ? 'CNPJ ' + v(d.cnpj) + ', CPF do responsável ' : 'CPF ') + v(d.cpf_cnpj);
    return {
      fotografo_nome: v(d.nome_completo),
      fotografo_documento: documento,
      fotografo_endereco: v(endereco),
      fotografo_servicos: v((d.servicos || []).join(', ')),
      fotografo_precos: v(precos.join('; ')),
      fotografo_prazo: v(d.prazo_entrega_dias),
      contrato_versao: String(referenciaOficial().versao ?? VERSAO)
    };
  };
  const textoDeClausulas = cl =>
    (Array.isArray(cl) ? cl : []).map(([titulo, corpo]) => titulo + (corpo ? '\n' + corpo : '')).join('\n\n');
  // Texto oficial do Contrato de Fotógrafos (Controle de Termos ou catálogo-base) interpolado com os dados do cadastro,
  // sem juntar linhas, acrescentar pontuação ou alterar os parágrafos.
  const textoOficial = d => {
    const texto = window.LS?.termos?.conteudo?.('fotografos', 'contrato', dados(d));
    return texto != null && String(texto).trim() ? String(texto) : textoDeClausulas(clausulas(d));
  };
  const formatarLinha = linha => esc(linha).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  const htmlTextoOficial = texto =>
    String(texto || '')
      .replace(/\r\n?/g, '\n')
      .split(/(\n{2,})/)
      .map((bloco, i) => {
        if (i % 2) return '<br>'.repeat(bloco.length - 2);
        if (!bloco) return '';
        return '<p>' + bloco.split('\n').map(formatarLinha).join('<br>') + '</p>';
      })
      .join('');
  const rotuloVersao = valor => {
    const v = String(valor || '').trim() || VERSAO;
    return /^COD\s+/i.test(v) || /^V\d+$/i.test(v) ? v : 'Versão ' + v;
  };
  const html = (conteudo, paraAceite, versao = VERSAO) => {
    const corpo =
      typeof conteudo === 'string'
        ? htmlTextoOficial(conteudo)
        : (Array.isArray(conteudo) ? conteudo : [])
            .map(([t, x]) => '<p><strong>' + esc(t) + '</strong>' + (x ? ' ' + esc(x) : '') + '</p>')
            .join('');
    return (
      '<div class="contrato-fot-aviso">' +
      (paraAceite ? 'Confira seus dados e leia o contrato antes de confirmar o aceite. ' : '') +
      'Modelo para demonstração: o CNPJ da Love Sale, o prazo de aviso e o foro ainda precisam ser definidos pela rede. O aceite deste protótipo é simulado.</div>' +
      '<article class="contrato-fot-papel"><header><img src="' +
      LS.asset('logo-q.png') +
      '" alt="Love Sale"><h2>Contrato de Prestação de Serviços e Parceria</h2><small>' +
      esc(rotuloVersao(versao)) +
      ' · Fotógrafo parceiro</small></header>' +
      corpo +
      '</article>'
    );
  };
  // O aceite só vale para o texto e a versão oficiais atuais: se os dados ou o Controle de Termos mudarem, pede novo aceite.
  // Registros antigos com contrato_versao 1.0 continuam válidos enquanto o texto salvo bater com o modelo legado.
  const atual = (d, enviado = false) => {
    if (!d.contrato_em) return false;
    const ref = referenciaOficial();
    if (ref.rotulo && d.contrato_versao === ref.rotulo)
      return typeof d.contrato_texto === 'string' && d.contrato_texto === textoOficial(d);
    if (enviado && d.contrato_versao === '1.0')
      return JSON.stringify(d.contrato_texto) === JSON.stringify(clausulas(d, '1.0'));
    if (enviado && d.contrato_versao === VERSAO && String(ref.versao) === '1')
      return JSON.stringify(d.contrato_texto) === JSON.stringify(clausulas(d));
    return false;
  };
  const registrarAceite = (d, { texto, referencia } = {}) => {
    const ref = referencia || referenciaOficial();
    const conteudo = texto !== undefined ? texto : textoOficial(d);
    d.contrato_em = new Date().toLocaleString('pt-BR');
    d.contrato_versao = ref.rotulo;
    d.contrato_texto = conteudo;
    d.contrato_aceite = {
      usuario: d.email || '',
      codigo: ref.codigo,
      versao: ref.rotulo,
      data_hora: new Date().toISOString(),
      simulado: true
    };
    return ref;
  };
  // abrir({ d, cl, versao, paraAceite, aoAceitar }) · pop-up único do kit, no tamanho do contrato
  const abrir = ({ d, cl, versao, paraAceite = false, aoAceitar }) => {
    const ref = referenciaOficial();
    const conteudo = cl !== undefined ? cl : textoOficial(d);
    const rotulo = paraAceite ? versao || ref.rotulo : versao || d.contrato_versao || ref.rotulo;
    return LS.modal({
      titulo: 'Contrato de Prestação de Serviços',
      classe: '',
      largo: true,
      corpo: html(conteudo, paraAceite, rotulo),
      botoes: paraAceite
        ? [
            { txt: 'Cancelar', cls: 'contorno' },
            { txt: 'Aceitar e concluir', cls: 'verde', fn: aoAceitar }
          ]
        : [{ txt: 'Fechar', cls: 'contorno' }]
    })?.classList.add('contrato-fot-modal');
  };
  // resumo de um termo (os outros termos da rede)
  const termo = chave => {
    if (chave === 'contrato') return null;
    const t = window.FotografosDados.TERMOS[chave];
    return (
      '<div class="termo"><p><b>' +
      esc(t[0]) +
      '</b> Resumo da versão 1.0. O texto completo é preenchido com os seus dados e aceito por clique na tela.</p><ul>' +
      t[1].map(x => '<li>' + esc(x) + '</li>').join('') +
      '</ul></div>'
    );
  };

  window.FotografosContrato = Object.freeze({ VERSAO, clausulas, textoOficial, referenciaOficial, dados, html, atual, registrarAceite, abrir, termo });
})();
