/* Fotógrafos · documentos FICTÍCIOS de exemplo (só modelos, sem rosto, nome ou dados reais).
   Aparecem no "Ver"/"Abrir" quando o arquivo de teste não está guardado (sempre no protótipo).
   Vieram da versão aprovada de Fotógrafos. São registrados no kit: LS.campos.exemplos[chave]. */
(() => {
  'use strict';
  const K = LS.campos.desenho,
    MARCA = K.marca,
    SIL = K.silhueta,
    L = K.linha,
    T = K.texto,
    svgDoc = K.svg;
  const cartaoId = (x, y, s = 1, rot = 0) =>
    `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})"><rect width="320" height="200" rx="14" fill="cor:ilustra-verde-claro" stroke="cor:ilustra-verde" stroke-width="3"/><rect width="320" height="36" rx="14" fill="cor:ilustra-verde"/><rect y="22" width="320" height="14" fill="cor:ilustra-verde"/>${T(160, 24, 'DOCUMENTO DE IDENTIDADE', { s: 13, b: 1, c: 'cor:branco', a: 'middle' })}${SIL(18, 50, 0.85)}${[60, 85, 110, 135, 160].map(yy => L(130, yy, 170, 10)).join('')}</g>`;
  const MODELOS = {
    foto_perfil: () =>
      svgDoc(
        720,
        720,
        `<rect width="100%" height="100%" fill="cor:ilustra-gelo"/><circle cx="360" cy="300" r="140" fill="cor:ilustra-cinza"/><path d="M120 720c10-220 120-330 240-330s230 110 240 330z" fill="cor:ilustra-cinza"/>${T(360, 60, 'FOTO DE PERFIL · MODELO', { s: 22, b: 1, c: 'cor:azul-escuro', a: 'middle' })}${MARCA('55%')}`
      ),
    comprovante_residencia: () => K.contaLuz(),
    certificado_sisant: () =>
      svgDoc(
        720,
        960,
        `${T(360, 80, 'CERTIFICADO DE CADASTRO', { s: 26, b: 1, c: 'cor:azul-escuro', a: 'middle' })}${T(360, 110, 'Aeronave não tripulada · SISANT · documento de exemplo', { s: 14, c: 'cor:texto-suave', a: 'middle' })}<line x1="60" y1="135" x2="660" y2="135" stroke="cor:ilustra-petroleo" stroke-width="3"/>
      ${T(60, 190, 'NÚMERO DO CADASTRO', { s: 12, b: 1, c: 'cor:texto-suave' })}${T(60, 220, 'PP-000000000', { s: 22, b: 1 })}${T(60, 270, 'OPERADOR', { s: 12, b: 1, c: 'cor:texto-suave' })}${T(60, 296, 'NONONONO NONONONO', { s: 17, b: 1 })}
      ${T(60, 346, 'FABRICANTE / MODELO', { s: 12, b: 1, c: 'cor:texto-suave' })}${T(60, 372, 'NONONONO · NONONONO', { s: 17, b: 1 })}${T(400, 346, 'USO', { s: 12, b: 1, c: 'cor:texto-suave' })}${T(400, 372, 'NÃO RECREATIVO', { s: 17, b: 1 })}
      ${[430, 460, 490, 520].map((y, i) => L(60, y, 600 - (i % 2) * 140)).join('')}${T(60, 600, 'Válido até DD / MM / AAAA', { s: 15, b: 1 })}
      <rect x="460" y="640" width="200" height="200" fill="none" stroke="cor:texto-forte" stroke-dasharray="5 4"/>${T(560, 745, 'QR CODE', { s: 14, c: 'cor:texto-suave', a: 'middle' })}${MARCA('55%')}`
      ),
    documento_identidade: () => LS.asset('exemplo-cin.jpg'),
    selfie_documento: () =>
      svgDoc(
        720,
        900,
        `<rect width="100%" height="100%" fill="cor:ilustra-gelo"/><circle cx="360" cy="300" r="130" fill="cor:ilustra-cinza"/><path d="M110 900c10-250 120-380 250-380s240 130 250 380z" fill="cor:ilustra-cinza"/>${cartaoId(200, 520, 1, -6)}<ellipse cx="200" cy="700" rx="46" ry="34" fill="cor:ilustra-cinza"/><ellipse cx="520" cy="700" rx="46" ry="34" fill="cor:ilustra-cinza"/>${T(360, 70, 'SELFIE SEGURANDO O DOCUMENTO · MODELO', { s: 20, b: 1, c: 'cor:azul-escuro', a: 'middle' })}${MARCA('45%')}`
      ),
    portfolio: () =>
      svgDoc(
        900,
        600,
        `<rect width="100%" height="100%" fill="cor:ilustra-mesa"/>${[
          [70],
          [70],
          [70],
          [330],
          [330],
          [330]
        ]
          .map(
            ([x, y], i) =>
              `<g transform="translate(${x} ${y})"><rect width="260" height="230" rx="10" fill="${['cor:ilustra-ceu', 'cor:ilustra-areia', 'cor:ilustra-menta'][i % 3]}"/><path d="M40 190V110l90-60 90 60v80z" fill="cor:branco" opacity=".85"/><rect x="110" y="140" width="40" height="50" fill="cor:ilustra-cinza"/><circle cx="215" cy="45" r="18" fill="cor:amarelo"/></g>`
          )
          .join('')}${T(450, 45, 'PORTFÓLIO DE IMÓVEIS · MODELO', { s: 22, b: 1, c: 'cor:azul-escuro', a: 'middle' })}${MARCA('55%')}`
      )
  };
  Object.entries(MODELOS).forEach(([k, fn]) => {
    LS.campos.exemplos[k] = fn;
  });
})();
