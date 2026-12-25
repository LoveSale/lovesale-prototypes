# pdf.js (Mozilla)

Leitor de PDF usado em Contratos Digitáveis para desenhar, no celular, o PDF enviado pelo formulário.

- Versão 6.5.10 (build 17bb2442f), arquivos sem alteração, tirados da distribuição do Firefox. Projeto: https://github.com/mozilla/pdf.js
- Licença Apache 2.0 (texto no topo de `pdf.mjs`). Decodificadores de imagem em `wasm/`, com as licenças ao lado. Fontes padrão: `standard_fonts/LICENSE_FOXIT` e `standard_fonts/LICENSE_LIBERATION`.
- `compat.mjs` é nosso: completa funções recentes do JavaScript que navegadores de celular mais antigos ainda não têm. Carregue antes de `pdf.mjs`.
