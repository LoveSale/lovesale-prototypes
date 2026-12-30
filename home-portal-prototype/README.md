# Love Sale · Portal (protótipo)

Protótipo estático da Rede Love Sale: Home institucional, Sobre Nós, Área de trabalho, Login, Dashboard ADM, os cadastros da rede e o Design Kit. É HTML, CSS e JavaScript puros, sem framework e sem etapa de build.

> **Protótipo.** O login e a proteção da ADM funcionam só no navegador, e as APIs de sincronização não pedem autenticação. Use apenas dados fictícios (e-mails `@example.invalid`, CPFs de teste). O controle de acesso real fica no backend da aplicação oficial.

## Como rodar

Requisitos: Node.js 20 ou mais recente e Git.

```powershell
npm install
npm run serve
```

Abra `http://localhost:8000/`. Use sempre o servidor HTTP: aberto por `file://`, o modelo 3D e alguns scripts não carregam.

O Login já vem preenchido com o acesso de demonstração do SuperADM. Depois de entrar, a Home mostra o menu da conta e a ADM abre normalmente. O botão **Sair** fica no cabeçalho da ADM e no menu da conta da Home.

## Estrutura de pastas

```text
index.html                  Home (ponto de entrada)
app/
  login/                    Login do portal
  sobre-nos/                Sobre Nós
  captar-imovel/            Escolha do tipo de imóvel para captar (entrada do cadastro de Lojas Comerciais); acesso por conta em lib/auth/captacao.js
  area-trabalho/            Rotina pessoal, Minhas captações e atalhos para os setores da ADM
  minha-casa-minha-vida/    10 perguntas e respostas para consulta; aberta pela Área de trabalho dos cadastros
  dashboard/<modulo>/       Página do usuário de cada cadastro (inclui lojas e visitas)
  kit/                      Design Kit, Termos de aceitação, guia rápido e amostra da Home
components/
  dashboard/<modulo>/       Telas e dados de cada cadastro (dados.js, app.js e extras)
  home/                     Menu, ferramentas e conta da Home
  kit/                      Scripts das páginas do Design Kit
  site/                     Cabeçalho público padrão
dashboard-adm/              Moldura, rotas e estilo da ADM
  modulos/<modulo>.js       Visão de administrador de cada cadastro
lib/
  modulos.js                Catálogo único dos cadastros (fonte da Home, da ADM e da API)
  api/<modulo>.js           Regras de negócio e dados fictícios de cada cadastro
  validation/<modulo>.js    Validações próprias de cada cadastro
  kit/                      Utilitários do Design Kit (LS.*)
  auth/                     Sessão local do protótipo
styles/kit/                 Design Kit: tokens.css, kit.css e componentes/
prototipo/                  Botão Testes e sincronização com a Vercel
api/                        Funções da Vercel (testes e cadastros em Blob privado)
public/assets/              Logos, imagens e modelo 3D
starter-modulo/             Modelo para criar um cadastro novo
scripts/                    Servidor local, gerador de módulos, QA e verificação
tests/                      Testes Node (node:test + jsdom)
```

## Módulo Visita ao Imóvel

O fluxo de visitas vive dentro deste protótipo, em `app/dashboard/visitas/index.html` (URL pública: `/app/dashboard/visitas/`). O cartão **Visitas do dia** na Área de trabalho e o card **Visitas · pedidos e confirmações** na ADM abrem essa página.

- `components/dashboard/visitas/app.js` — router: escolhe a página conforme o cargo e a rota, sem mudar o endereço ao trocar de perfil.
- `components/dashboard/visitas/paginas/` — cada tela registra `window.PaginasVisitas.<nome> = function(ctx){ HTML }` (registry global, sem build).
- `components/dashboard/visitas/fluxo-app.js` — estado, ações (`LS.acao`) e ligação de campos.
- `lib/api/visitas.js` e `lib/validation/visitas.js` — regras, status 01–11 e campos C01/C07.
- `dashboard-adm/modulos/visitas.js` — visão de administrador (grid P2 e C02).

## Arquitetura dos cadastros

- **Catálogo único:** `lib/modulos.js` lista os cadastros (`codigo`, `nome`, `sigla`, `ns`, `scripts`, `mensagens`). A Home, o seletor **Cadastre-se**, a ADM, os convites, a página de Testes e a API leem dali.
- **Dependências declaradas:**
  - `dependeDe` lista os módulos que precisam carregar antes. Define a ordem dos scripts na ADM e não aceita ciclo.
  - `integraCom` lista os módulos usados só em tempo de execução, se estiverem na página. Sempre por função: `const L = () => window.ApiLideres || null`.
  - O teste `tests/dependencias-modulos.test.cjs` falha se um módulo usar outro sem declarar, ou se gravar no armazenamento de outro módulo. Para isso, use uma função pública da API dele (ex.: `ApiLideres.entrarComoLider`).
- **Telas × regras:** as regras e as mudanças de status ficam em `lib/api/<modulo>.js` (`API.acoes`). As telas em `components/dashboard/<modulo>/` e `dashboard-adm/modulos/<modulo>.js` só desenham com `LS.ui` e `LS.campos`.
- **Ações de clique:** `LS.acao('nome', fn)` registra o `data-act` da página. Na ADM todos os módulos dividem a mesma página, por isso use o prefixo da sigla (`vis-aprovar`). Um nome repetido gera aviso no console, fica em `LS.acoesDuplicadas` e quebra `tests/acoes-unicas.test.cjs`. Para trocar de propósito, use `LS.acao(nome, fn, { substituir: true })`.
- **Caminhos:** use `LS.raiz` e `LS.asset('arquivo.png')`, nunca caminhos relativos montados à mão.
- **Armazenamento:** cada cadastro grava no `localStorage` com o próprio `ns` (`ls-<codigo>-v1`), via `LS.store(ns)`.

## Como plugar um módulo

### 1. Veja o starter funcionando

Abra `http://localhost:8000/starter-modulo/index.html`. Na **visão do usuário**, crie a conta, use **Preencher essa parte** em cada etapa e envie o cadastro. Depois entre como SuperADM pelo Login e abra **Prévia da ADM**. O módulo de amostra não aparece nos menus oficiais.

### 2. Atualize a main e gere o módulo

```powershell
git switch main
git pull
node scripts/criar-modulo.mjs --codigo <codigo> --nome "<Nome do módulo>" --sigla <SIGLA> --simular
node scripts/criar-modulo.mjs --codigo <codigo> --nome "<Nome do módulo>" --sigla <SIGLA>
```

- `--codigo`: minúsculas e números, sem acento, espaço ou hífen (ex.: `vistoriadores`). Vira a pasta, a rota da ADM e a chave `ls-<codigo>-v1`.
- `--sigla`: 2 a 4 letras maiúsculas, única no catálogo (ex.: `VIS`). Vira o código dos cadastros (`VIS-0001`) e o prefixo das ações (`vis-aprovar`).
- `--simular` mostra o plano sem gravar. `--sem-registro` copia os arquivos sem mexer no catálogo.

O gerador copia os seis arquivos do starter para os caminhos oficiais, acrescenta o módulo no fim de `lib/modulos.js` e roda `npm run modulos:adm`, que regenera o bloco de scripts de `dashboard-adm/index.html`. O módulo passa a aparecer no **Cadastre-se** da Home, na ADM, nos convites e nos Testes, sem editar a Home.

### 3. Escreva o módulo

1. `components/dashboard/<codigo>/dados.js`: etapas, campos, status, mensagens e tutorial.
2. `lib/validation/<codigo>.js`: validações próprias. As comuns já estão em `LS.campos.validar`.
3. `lib/api/<codigo>.js`: dados fictícios variados (`@example.invalid`) e todas as regras em `API.acoes`. Exponha `aguardaAdm(r)` e `grupoCadastro(r)`.
4. `components/dashboard/<codigo>/app.js` e `dashboard-adm/modulos/<codigo>.js`: só peças do kit. Antes de criar uma tela, procure a peça no Design Kit.
5. Se usar outro cadastro, declare em `dependeDe` ou `integraCom` no catálogo.
6. Arquivos extras (contrato, preços): crie em `components/dashboard/<codigo>/`, acrescente o nome em `scripts` no catálogo e rode `npm run modulos:adm`.

### 4. O que um módulo novo não deve tocar

- `index.html`, `styles/home/` e `components/home/`: a Home lê o catálogo sozinha.
- Arquivos de outros módulos.
- `styles/kit/` e `lib/kit/`: mudança global vai em commit separado, com o Design Kit atualizado e o responsável por ele avisado antes.
- `starter-modulo/`: o starter continua como modelo para o próximo módulo.
- O bloco gerado de `dashboard-adm/index.html` nunca é editado à mão. Em conflito, mantenha as duas entradas em `lib/modulos.js` e rode `npm run modulos:adm`.

## Testes e verificação

```powershell
npm test                 # testes Node (node --test tests/*.test.cjs)
npm run verify           # sintaxe, segredos e padrões nos arquivos alterados (sem alteração: confere tudo)
npm run verify:all       # o mesmo em todos os arquivos rastreados (use antes do push na main)
npm run verify:release   # tudo + exige branch própria (só para quem trabalha em branch)
npx playwright install chromium
npm run qa:visual -- --modulo <codigo> --tag primeira-versao
```

- Crie `tests/<codigo>.test.cjs` a partir de `tests/starter-modulo.test.cjs`.
- No navegador, confira o fluxo completo do usuário, **Dashboard ADM → Cadastros → <Nome>**, a ficha e o Design Kit, além de uma regressão básica: Home, Login, ADM e um módulo já aprovado.
- Os testes da ADM usam a senha de demonstração do Login. Para outra senha, defina `LS_ADM_SENHA`.

## Publicação na Vercel

O projeto é estático: raiz do repositório como diretório do site, sem build. O `.vercelignore` tira do site os testes, os scripts e os arquivos `.md`. O `vercel.json` define os cabeçalhos de segurança, que o `npm run serve` também aplica localmente.

### Sincronizar os testes e os cadastros

Conecte um **Vercel Blob privado** ao projeto. As funções `api/testes.mjs`, `api/cadastros.mjs` e `api/mensagens.mjs` usam a variável `BLOB_READ_WRITE_TOKEN`. Sem ela, as páginas continuam só no `localStorage`.

- **Testes do gestor:** qualquer visitante pode abrir **Testes** e registrar um teste. A página `testes/index.html` reúne os registros por módulo (ex.: `testes/index.html?m=corretores`). O navegador consulta o servidor ao abrir, ao voltar para a aba (no máximo uma vez a cada 30 s) e a cada 60 s só na página de Testes. Depois de uma falha, a espera cresce de 30 s a 15 min.
- **Tecla Enter:** `lib/kit/ls-enter.js` leva ao próximo campo em todos os formulários; para deixar um trecho de fora, use `data-enter="nao"`.
- **Mensagens:** cada uma tem número fixo em `lib/mensagens-codigos.js` (o GitHub dá o número das novas a cada push na `main`). A ADM edita em Mensagens ADM Interno e a edição vale para todos por `api/mensagens.mjs`. Os pop-ups de aviso ou pergunta fixa ficam em `lib/mensagens-popups.js`.
- **Balões dos botões:** os textos ficam em `lib/baloes-textos.js` e aparecem ao passar o mouse (hoje em Lojas Comerciais e Captar Imóvel). Enquanto a área está com `travado: false`, qualquer visitante edita pelo menu **Testes › Editar balões**, e o texto vai para o Blob por `api/baloes.mjs`. Para encerrar, rode `npm run baloes:travar -- lojas`: o script traz os textos do site para o código e desliga a edição. Confira o diff e publique.
- **Cadastros:** cada módulo vira um JSON privado em `homepage-prototype/cadastros/<ns>.json`. O cabeçalho `X-LoveSale-Cadastros: 1` do `vercel.json` liga `prototipo/sincronia-cadastros.js`. Só `cadastros`, `mensagens` e `itens` das consultas saem do navegador; `sessao`, rascunhos e `contas` ficam locais.
- O Blob do plano Hobby tem limite de gravações. Não encurte os intervalos de consulta.
