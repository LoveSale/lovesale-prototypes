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
  const html = (cl, paraAceite, versao = VERSAO) =>
    '<div class="contrato-fot-aviso">' +
    (paraAceite ? 'Confira seus dados e leia o contrato antes de confirmar o aceite. ' : '') +
    'Modelo para demonstração: o CNPJ da Love Sale, o prazo de aviso e o foro ainda precisam ser definidos pela rede. O aceite deste protótipo é simulado.</div>' +
    '<article class="contrato-fot-papel"><header><img src="' +
    LS.asset('logo-q.png') +
    '" alt="Love Sale"><h2>Contrato de Prestação de Serviços e Parceria</h2><small>Versão ' +
    esc(versao) +
    ' · Fotógrafo parceiro</small></header>' +
    cl.map(([t, x]) => '<p><strong>' + esc(t) + '.</strong> ' + esc(x) + '</p>').join('') +
    '</article>';
  // o aceite só vale para o texto atual: se os dados mudarem, o contrato precisa ser aceito de novo
  const atual = (d, enviado = false) =>
    !!d.contrato_em && (d.contrato_versao === VERSAO || (enviado && d.contrato_versao === '1.0')) &&
    JSON.stringify(d.contrato_texto) === JSON.stringify(clausulas(d, d.contrato_versao));
  // abrir({ d, paraAceite, aoAceitar }) · pop-up único do kit, no tamanho do contrato
  const abrir = ({ d, cl, paraAceite = false, aoAceitar }) =>
    LS.modal({
      titulo: 'Contrato de Prestação de Serviços',
      classe: '',
      largo: true,
      corpo: html(cl || clausulas(d), paraAceite, cl ? d.contrato_versao : VERSAO),
      botoes: paraAceite
        ? [
            { txt: 'Cancelar', cls: 'contorno' },
            { txt: 'Aceitar e concluir', cls: 'verde', fn: aoAceitar }
          ]
        : [{ txt: 'Fechar', cls: 'contorno' }]
    })?.classList.add('contrato-fot-modal');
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

  window.FotografosContrato = Object.freeze({ VERSAO, clausulas, html, atual, abrir, termo });
})();
