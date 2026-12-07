# lovesale-gestor-prototype — protótipo estático do Dashboard do Gestor

Versão estática (HTML + CSS + JS puro, sem build e sem framework) do Dashboard do Gestor (ADM), feita para subir na Vercel e permitir teste manual por clique, sem depender do backend ou do ambiente Next.js do projeto principal. Não é um fork do código do `lovesale-front-web`: é uma recriação visual, à parte, pensada só para demonstração. A única parte com backend é o botão de Testes (`api/testes.js`), que usa uma função serverless da Vercel para salvar o feedback num arquivo no Vercel Blob.

O visual parte do documento oficial "PROTÓTIPO · DASHBOARD DA ADM · VISUAL E COMPONENTES" (classes CSS `.app`, `.lateral`, `.cabecalho`, `.grade`, `.botao` etc., regras DA-01 a DA-25), mas foi depois atualizado (fonte Inter, paleta azul-claro/branco, cabeçalho sem degradê, sidebar branca com sombra, sombra de cartão mais suave) para seguir o mesmo padrão visual redesenhado do `lovesale-portal-prototype`, sem mexer na estrutura/classes originais. Uma exceção deliberada: o menu lateral usa o acordeão por grupo (grupos recolhidos por padrão, abrindo ao clicar no título) que já existia no app React, em vez da lista sempre aberta do mockup oficial — mantém a navegação mais curta com 40 setores.

## Como funciona

1. `index.html` só carrega a fonte Inter e os arquivos `estilo.css` e `app.js`; todo o conteúdo é montado em `#app` pelo JavaScript.
2. `app.js::renderizar` lê a rota atual pelo hash da URL (`rotaAtual`) e desenha o menu lateral (`renderMenu`) mais a área principal: início (`renderInicio`), um setor (`renderSetor`) ou a tela de permissões (`renderPermissoes`).
3. Os 40 setores/7 grupos ficam no array `GRUPOS_SETORES` no topo de `app.js` — mesmos códigos e nomes usados em `lovesale-front-web/lib/nav/setores.ts`, para bater com o backend se um dia isso virar o sistema real. Cada grupo é um acordeão (`gruposAbertos`, `alternarGrupo`): começa recolhido e abre ao clicar no título; o grupo do setor atual abre sozinho (`grupoIdDoSetor`).
4. Cada setor mostra o cabeçalho (faixa, degradê, selo "Área protegida", relógio do gestor atualizado a cada 30s por `setInterval`) e uma grade de 12 quadros ainda sem função; clicar em "Abrir" chama `montarAviso`, que mostra o balão escuro "Botão N de [setor]: ainda sem função" (mesmo comportamento do mockup para setor/quadro ainda não implementado).
5. A tela `#/permissoes` é a única com alguma lógica real de UI: pede para "definir uma senha master" de demonstração, depois permite criar e revogar permissões temporárias por setor (com nível Só ver / Editar). Tudo isso é salvo só no navegador via `localStorage` (chave `lovesale_gestor_demo_v1`) — não existe backend, 2FA ou validação de senha de verdade; qualquer valor digitado é aceito.
6. Um link "← Voltar ao portal" no cabeçalho (`renderCabecalho`) aponta para o `lovesale-portal-prototype` já publicado, pra navegar entre os dois protótipos sem depender do botão voltar do navegador.
7. O botão flutuante "🗒 Testes" (`renderTestesBotao`/`renderTestesMenu`/`ligarEventosTestes` em `app.js`), no padrão técnico "BOTÃO DE TESTES · TESTES DO ARMANDO", substituiu o antigo botão de Notas em todas as páginas. Clicar nele abre um menu com 3 opções: "Testes desta página" (painel com os testes já criados ali, cada um com checkbox + texto + lixeira), "Criar teste" (pop-up centralizado com foco automático, mínimo de 3 caracteres) e "Ver página de testes" (visão geral `#/testes`, agrupada por módulo/setor, com filtros, "Copiar abertos" e "Ir para esta página →"). Marcar a checkbox risca o teste, deixa verde e manda pro final da lista, com data e autor. `criarTeste`/`editarTexto`/`alternarConcluido`/`apagarTeste` gravam primeiro no `localStorage` e só depois mandam pro servidor com debounce de 2,5 s (nova tentativa a cada 60 s se a rede cair); a função serverless `api/testes.js` lê e grava tudo num único `testes_armando.json` no Vercel Blob (store `lovesale-gestor-notas`, acesso privado, autenticado via OIDC — sem token manual), resolvendo conflito por carimbo de tempo (`ts`) quando duas pessoas editam o mesmo teste.

## Estrutura

```
lovesale-gestor-prototype/
├── index.html        # casca HTML, só carrega a fonte e os dois arquivos abaixo
├── estilo.css         # CSS portado do mockup oficial (cores e classes DA-01 a DA-25) + estilo do botão/painel de Testes
├── app.js             # dados dos 40 setores + toda a lógica de renderização, rotas e o botão de Testes
├── api/
│   └── testes.js      # função serverless: GET lista testes, POST cria/atualiza um teste (Vercel Blob)
├── package.json       # só a dependência @vercel/blob, usada pela função serverless
└── assets/
    └── love-sale-logo.png   # logo oficial, copiado de lovesale-front-web/public/assets
```

## Rodando localmente

Só os arquivos estáticos (HTML/CSS/JS) funcionam com qualquer servidor estático, sem dependências:

```powershell
npx serve .
```

O botão de Testes (`/api/testes`) só funciona publicado na Vercel ou via `vercel dev` (a função serverless e o Vercel Blob não existem num `npx serve` comum).

## Publicando na Vercel

```powershell
npx vercel --prod
```

Aceite os valores padrão (projeto sem framework, diretório raiz). A Vercel detecta `api/testes.js` como função serverless automaticamente, instala o `@vercel/blob` do `package.json` e publica o resto como está, sem passo de build.

O armazenamento do botão de Testes já está criado e conectado ao projeto (Blob store `lovesale-gestor-notas`, access privado, credenciais via OIDC — não precisa copiar token nenhum; é a mesma store que já guardava as notas antigas, só que agora no arquivo `testes_armando.json`). Isso é único por projeto Vercel; se um dia este protótipo for movido para outro projeto/conta, repetir: `vercel storage create <nome> --type blob --access private` e `vercel storage connect <nome>`.

## Pontos de atenção / fora de escopo

- **Sem login/senha de acesso ao site.** O documento de padrão técnico pede login para o gestor e o programador (regra BT-21), e o `criado_por`/`concluido_por`/`alterado_por` de cada teste viriam desse login; isso não foi implementado aqui — em vez disso, todo teste usa o nome fixo "Gestor Love Sale". Sem login, qualquer pessoa com o link também consegue criar/editar/apagar testes.
- **"Segundo nível" dentro de um mesmo pop-up (BT-13 do padrão técnico) não se aplica aqui** — os poucos pop-ups do protótipo (ex.: permissões temporárias) já têm sua própria rota/hash, então já caem naturalmente numa chave de página distinta.
- **O link direto de cada teste usa o hash da própria rota** (ex.: `#/setor/vendas_imoveis`), em vez do formato `?tela=chave` do padrão técnico — mesmo resultado (abre a página certa na mesma aba), adaptado ao roteamento por hash que o protótipo já usava.
- **Ícone único e genérico para todos os 40 setores** no menu lateral (o mockup oficial tem um ícone próprio por setor; desenhar 40 SVGs à mão ficou fora do escopo desse protótipo rápido).
- **Permissões temporárias é só uma demonstração visual**: senha master, código 2FA e senha de confirmação aceitam qualquer valor digitado, e tudo fica salvo apenas no `localStorage` do navegador (não sincroniza entre pessoas nem persiste entre dispositivos).
- **Testes ficam numa store do Vercel Blob separada da do `lovesale-portal-prototype`** — os testes daqui não aparecem lá e vice-versa, cada protótipo tem sua própria lista.
- Nenhum dado real de colaborador, senha ou e-mail está no código — os exemplos de nome/motivo são digitados na hora pelo usuário do protótipo.
