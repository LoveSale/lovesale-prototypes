# lovesale-portal-prototype — protótipo estático do portal (tela inicial + módulos)

Versão estática (HTML + CSS + JS puro, sem build e sem framework) da tela inicial do portal — a primeira tela que o cliente vê depois do login, com o menu lateral de módulos — mais páginas de exemplo navegáveis de alguns módulos, incluindo um seletor de perfil que mostra o que cada tipo de usuário vê. Feita para subir na Vercel e permitir teste manual por clique, sem depender do backend ou do ambiente Next.js do projeto principal. O visual (fonte Inter, paleta azul-claro/branco, sidebar branca com sombra, topbar fixa com busca/avatar, cartões de promoção, badges sequenciais por grupo) foi redesenhado para seguir uma referência externa (`iricent-ls-d5d704.netlify.app`); o mesmo padrão visual foi então aplicado também ao `lovesale-gestor-prototype`. Não é um fork de nenhum projeto nem do código do `lovesale-front-web`: é uma recriação visual, à parte, pensada só para demonstração.

## Como funciona

1. `index.html` só carrega a fonte Inter e os arquivos `estilo.css` e `app.js`; todo o conteúdo é montado em `#app` por `app.js::renderizar`, que lê a rota atual pelo hash da URL (`app.js::rotaAtual`), igual ao `lovesale-gestor-prototype`.
2. A tela inicial de verdade é a de login (`app.js::renderLogin`, rota `#/login`): `renderizar` redireciona pra lá sempre que a variável `logado` (persistida em `localStorage` na chave `lovesale_portal_logado`) estiver `false`, e redireciona pra `#/inicio` se tentar abrir `#/login`, `#/cadastro` ou `#/recuperar-senha` já logado (`ROTAS_PUBLICAS`). O formulário de login (`ligarEventosLogin`) compara usuário/senha com as constantes fixas `LOGIN_USUARIO_DEMO`/`LOGIN_SENHA_DEMO` (hoje `Armando`/`Amor121212`); acertando, marca `logado = true` e leva pro portal, errando, mostra "Usuário ou senha incorretos." sem recarregar a página. O login também tem um botão real "Continuar com o Google" (`app.js::iniciarGoogleSignIn`/`aoReceberCredencialGoogle`), usando a biblioteca oficial do Google (Google Identity Services, carregada em `index.html`) com o `GOOGLE_CLIENT_ID` do projeto: abre o seletor de conta Google de verdade e, ao confirmar, decodifica o JWT retornado (só o payload, sem verificar assinatura — não há backend) pra pegar nome/e-mail e logar. O nome mostrado na topbar (`usuarioLogadoNome`, persistido em `lovesale_portal_usuario_nome`) passa a ser o da conta Google usada; no login comum ou ao sair, volta pro "Usuário Love Sale" padrão. O ícone de saída na topbar (`#botao-sair`) limpa o `localStorage` e chama `google.accounts.id.disableAutoSelect()` pra não logar sozinho de novo, voltando pro login. A partir do login dá pra ir pra `#/cadastro` (`app.js::renderCadastro`, campos nome/e-mail/senha/telefone/perfil com CRECI ou CPF/CNPJ condicionais conforme o perfil escolhido) e pra `#/recuperar-senha` (`app.js::renderRecuperarSenha`, só pede o e-mail); os dois só simulam o resultado (mensagem de sucesso) e voltam pro login, sem salvar nem enviar nada de verdade.
3. Os 21 módulos e os 3 grupos do menu (`MODULOS`, `GRUPOS` no topo de `app.js`) são os mesmos códigos, nomes e `visibleToPerfis` de `lovesale-front-web/lib/nav/modules.ts` (`NAV_MODULES`/`NAVIGATION_GROUPS`). O menu lateral (`app.js::renderMenu`/`renderItemMenu`) é um acordeão de grupo único aberto por vez (`grupoAbertoId`), com badge de letra sequencial recalculado por grupo a cada render (`app.js::recalcularBadges`/`BADGES`) e ícone SVG próprio por módulo (`app.js::ICONES`).
4. O seletor "Ver como perfil" (`renderPerfilDemo`, `perfilAtual`) refaz o filtro de `visibleToPerfis`: `app.js::modulosVisiveis` esconde do menu/cartões os módulos já implementados que não são do perfil escolhido, igual ao `Sidebar.tsx` do projeto principal.
5. Módulos com `implementado: true` abrem uma página de exemplo de verdade (dados fictícios, só leitura): `Imóveis` (`app.js::renderImoveis`/`renderImovelDetalhe`), `Negociações` (`renderNegociacoes`), `Equipes` (`renderEquipes`), `Rede` (`renderRede`) e `Administração` (`renderAdministracao`). `Dashboard do Gestor` navega (na mesma aba, então o botão "voltar" do navegador retorna ao portal) para o `lovesale-gestor-prototype` já publicado, em vez de recriar a tela aqui.
6. Os outros 15 módulos (sem tela própria) ganham, ao serem abertos, uma grade numerada de "submódulos" (`app.js::renderModuloSubmodulos`) — réplica do primeiro nível de submenus da referência externa, nested também dentro do próprio menu lateral quando o módulo está selecionado (`.nav-sub`/`.nav-sub-categoria`). Um submódulo "folha" abre um balão de aviso ao clicar em "Abrir"; uma categoria com "N opções" (segundo nível, não replicado) aparece só como rótulo, sem clique.
7. Se o perfil for trocado enquanto uma página de módulo implementado está aberta e o novo perfil não tiver acesso, `app.js::renderModulo` mostra um aviso de "acesso restrito" em vez do conteúdo (mesma ideia do `RequirePerfil`/gating de rota do projeto principal).
8. A topbar (`app.js::renderTopo`) tem uma busca e um sino decorativos, um avatar com as iniciais do perfil atual e o ícone de saída (`#botao-sair`) que desloga; a faixa de 3 cartões de promoção (`app.js::renderPromoCards`/`PROMOS`) aparece em toda página, copiada da referência.
9. O botão flutuante "🗒 Testes" (`app.js::renderTestesBotao`/`renderTestesMenu`), no padrão técnico "BOTÃO DE TESTES · TESTES DO ARMANDO", substituiu o antigo botão de Notas em todas as páginas. Clicar nele abre um menu com 3 opções: "Testes desta página" (painel com os testes já criados ali), "Criar teste" (pop-up centralizado, com foco automático no campo, mínimo de 3 caracteres) e "Ver página de testes" (visão geral `#/testes`, agrupada por módulo/tela, com filtros, "Copiar abertos" e "Ir para esta página →"). Cada teste é uma única linha de texto com checkbox (ao marcar, risca, fica verde e vai para o fim da lista) e lixeira (apaga só da tela, continua no servidor). `app.js::criarTeste`/`editarTexto`/`alternarConcluido`/`apagarTeste` gravam primeiro no `localStorage` e depois mandam pro servidor com debounce de 2,5 s (`agendarEnvio`/`enviarTeste`), com nova tentativa a cada 60 s se a rede cair; `api/testes.js` lê e grava tudo num único `testes_armando.json` no Vercel Blob (mesma store que já existia, usada antes pelas notas), resolvendo conflito por carimbo de tempo (`ts`) quando duas pessoas editam o mesmo teste.
10. Logo acima do botão de Testes, um botão "Ir para ADM" (`app.js::renderIrAdmBotao`) aparece em toda página quando o perfil atual é "Todos os módulos" ou "Administrador" (mesma regra de visibilidade do módulo "Dashboard do Gestor"); ao clicar, navega na mesma aba para o `lovesale-gestor-prototype` publicado (`GESTOR_PROTOTIPO_URL`).

## Estrutura

```
lovesale-portal-prototype/
├── index.html        # casca HTML, só carrega a fonte e os dois arquivos abaixo
├── estilo.css         # CSS no mesmo padrão do lovesale-gestor-prototype (cores, cartões, menu lateral, catálogo, listas, testes)
├── app.js             # dados de módulos/grupos/perfis + mock de imóveis/negociações/equipe/rede/admin + rotas + testes
├── api/
│   └── testes.js      # função serverless (GET/POST) que lê e grava testes_armando.json no Vercel Blob
├── package.json       # dependência @vercel/blob usada por api/testes.js
└── assets/
    └── love-sale-logo.png   # logo oficial, copiado de lovesale-front-web/public/assets
```

## Rodando localmente

Só arquivos estáticos, funciona com qualquer servidor estático, sem dependências:

```powershell
npx serve .
```

## Publicando na Vercel

```powershell
npx vercel --prod
```

Aceite os valores padrão (projeto sem framework, diretório raiz). Sem passo de build — só a função serverless `api/testes.js` precisa de uma store do Vercel Blob linkada ao projeto (`npx vercel blob create-store <nome> --access private --yes`, uma vez só).

## Pontos de atenção / fora de escopo

- **Só 5 módulos têm página de exemplo de verdade** (Imóveis, Negociações, Equipes, Rede, Administração); os demais mostram a grade de submódulos. `Dashboard do Gestor` aponta para o protótipo separado já existente (projeto Vercel distinto, com seus próprios testes salvos em Vercel Blob) — navega na mesma aba, então "voltar" retorna ao portal, mas não é um deploy único.
- **Submódulos replicados só no primeiro nível.** Uma categoria como "Documentos Vendas — 12 opções" fica como uma única linha/cartão, sem abrir os 12 itens reais de dentro dela. Clicar em "Abrir" de qualquer submódulo-folha sempre mostra o mesmo balão de aviso genérico, nunca uma tela própria.
- **Busca e sino da topbar são só decorativos** — não filtram nem notificam nada de verdade. O seletor "Posição da navegação" (vertical/horizontal) da referência externa não foi replicado.
- **Dados fictícios e fixos no código** (`IMOVEIS`, `NEGOCIACOES`, `EQUIPE`, `REDE`, `ADMIN_PENDENTES` em `app.js`) — não vêm de nenhum backend; os botões da página de imóvel (Tenho interesse, WhatsApp, Favoritar) só mostram um aviso, não fazem nada de verdade.
- **As telas de login (`#/login`), cadastro (`#/cadastro`) e recuperar senha (`#/recuperar-senha`) são só um portão de demonstração, sem autenticação de verdade.** Cadastro e recuperar senha não salvam nem enviam nada: só mostram a mensagem de sucesso e voltam pro login (não existe o segundo passo de "confirmar nova senha com token", presente no `lovesale-front-web`). O usuário e a senha são constantes fixas no código (`LOGIN_USUARIO_DEMO`/`LOGIN_SENHA_DEMO` em `app.js`, hoje `Armando`/`Amor121212`) — não há backend, cadastro de usuários nem recuperação de senha de verdade; trocar o acesso significa editar essas duas constantes. O estado "logado" fica só no `localStorage` do navegador (`lovesale_portal_logado`), sem sessão real e sem link com o `visibleToPerfis`. O seletor "Ver como perfil" continua sendo só uma simulação visual do filtro; não autentica nada e qualquer pessoa com o link pode trocar de perfil livremente depois de "entrar". O botão de Testes também não tem login próprio (regra BT-21 do padrão técnico não foi implementada) — `criado_por`/`concluido_por`/`alterado_por` usam sempre o nome fixo "Usuário Love Sale", independente de qual conta (demo ou Google) fez login.
- **O login com Google é real (OAuth de verdade via Google Identity Services), mas só na autenticação — não é uma sessão segura.** Não há backend validando o token: o `app.js::aoReceberCredencialGoogle` só decodifica o JWT no navegador (sem checar assinatura) pra pegar nome/e-mail e marcar `logado = true`. O `GOOGLE_CLIENT_ID` é público (vai no código-fonte, como é normal em credenciais OAuth de cliente web) e está autorizado só para as origens `http://localhost:5055` e `https://lovesale-portal-prototype.vercel.app` no Google Cloud Console; abrir o protótipo em outro domínio/porta faz o botão do Google falhar.
- **"Segundo nível" dentro de um mesmo pop-up (BT-13 do padrão técnico) não se aplica aqui** — cada pop-up do protótipo (ex.: detalhe de imóvel) já tem sua própria rota/hash, então já cai naturalmente numa chave de página distinta.
- **O link direto de cada teste usa o hash da própria rota** (ex.: `#/modulo/C`), em vez do formato `?tela=chave` do padrão técnico — mesmo resultado (abre a página certa na mesma aba), adaptado ao roteamento por hash que o protótipo já usava.
- **Testes ficam numa store do Vercel Blob separada da do `lovesale-gestor-prototype`** (mesma store que já guardava as notas antigas, só que agora no arquivo `testes_armando.json`) — os testes daqui não aparecem lá e vice-versa, cada protótipo tem sua própria lista.
- Nenhum dado real de usuário está no código.
