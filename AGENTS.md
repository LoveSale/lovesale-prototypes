# AGENTS.md: Portal Love Sale

Instruções para quem programa neste portal, pessoa ou IA. Leia antes de criar ou mudar qualquer tela.
O portal é um protótipo estático em HTML, CSS e JavaScript, sem build.
Os caminhos e os comandos deste arquivo partem da pasta `home-portal-prototype/`.
Se a pasta em que você trabalha tiver um AGENTS.md próprio (ex.: Visitas), siga os dois. Se eles se contradisserem, pergunte ao responsável pelo projeto.

### O que este projeto é

**É o frontend de teste para o Armando validar telas, textos e fluxos. Não é o projeto final.**

- Faça a tela funcionar de verdade para quem testa: todo botão responde, todo fluxo chega ao fim e nada depende de explicação técnica.
- Não crie backend, banco de dados, pagamento, envio real de e-mail ou WhatsApp, nem login real. Simule com dados fictícios.
- Os dados ficam no navegador (`localStorage`). No site da Vercel, os cadastros, os testes e os textos dos balões também são sincronizados entre navegadores pela pasta `api/`. Por isso, o que você digita lá pode aparecer para outras pessoas: use só dados fictícios. No seu computador, nada sai do navegador.
- A pasta `api/` já está pronta. Não crie outra API sem falar com o responsável pelo projeto.
- As regras ficam em `lib/api/<codigo>.js`, separadas da tela, para servirem de referência ao projeto final.
- Senha, permissão e bloqueio daqui são só demonstração. A segurança de verdade é do backend do projeto final.
- Tela aprovada aqui quer dizer visual e fluxo aprovados, não sistema pronto para uso.

### Só computador, por enquanto

**No início, faça somente as telas de computador** (1280, 1440 e 1920 px). Versão de celular só quando o Armando pedir.
Não apague o que o Design Kit já adapta para telas menores.

## 1. Comece assim

1. Rode `npm install` (uma vez) e `npm run serve`.
2. Abra o Design Kit: `http://localhost:8000/app/kit/index.html`. É a fonte única do visual.
3. Leia só o guia da sua tarefa:

| Tarefa                        | Guia (`app/kit/index.html?secao=...`) |
| :---------------------------- | :------------------------------------ |
| Montar a tela de uma role     | `montar-tela-usuario`                 |
| Montar a tela da role na ADM  | `montar-tela-adm`                     |
| Corrigir um módulo que já existe | `corrigir-modulo` |
| Ligar Preencher, Testes e balões | `usar-utilitarios` |
| Criar uma peça que não existe | `peca-nova`                           |
| Usar uma peça pronta          | `como-usar`                           |
| Todas as regras de design     | `regras`                              |
| Todos os guias e documentos   | `guias-armando`                       |

### PDF ou documento do Armando

O Armando pode enviar PDFs com telas desenhadas. O desenho desses PDFs muitas vezes **não segue o padrão Love Sale**. Mesmo quando a tela vem desenhada, o visual é sempre o do Design Kit.

| Tire do PDF | Ignore no PDF e use o Design Kit |
| :--- | :--- |
| Campos, opções e o que é obrigatório | Cores, letras, cantos e sombras |
| Textos, mensagens e a ordem das etapas | Formato e lugar dos botões |
| Regras, prazos, status e quem pode o quê | Pop-ups, cabeçalho, GRID e menus |

- Copie os textos como estão, inclusive `...` e `att..`.
- Para cada elemento do PDF, ache a peça igual no Design Kit. Se não existe, siga a seção 7.
- Se o PDF contradiz uma regra do portal ou falta informação, pergunte ao responsável pelo projeto antes de fazer.
- Na entrega, diga o que ficou diferente do PDF e por quê.

## 2. O que nunca fazer

- Criar botão, pop-up, campo, GRID ou cor própria quando o Design Kit já tem.
- Usar código de cor, `<dialog>`, `alert`, `confirm`, `onclick` no HTML ou imagem em base64.
- Renomear classe, token ou função do kit.
- Pôr regra de negócio dentro de uma tela.
- Usar senha, e-mail, CPF ou outro dado real. Só dados fictícios (`@example.invalid`). A única exceção é o acesso de demonstração que já vem preenchido no Login.
- Escrever texto ou comentário em outro idioma. É tudo em português do Brasil.
- Mudar arquivo de outro módulo, ou editar à mão o bloco de scripts de `dashboard-adm/index.html`.
- Decidir regra de negócio sozinho. Na dúvida, pergunte ao responsável pelo projeto.

## 3. Onde fica cada coisa

| Arquivo | O que tem |
| :--- | :--- |
| `lib/modulos.js` | Catálogo das roles: código, nome, sigla e chave de dados |
| `app/dashboard/<codigo>/index.html` | Página da role: carrega o kit e o módulo |
| `components/dashboard/<codigo>/dados.js` | Etapas, campos, status, mensagens e tutorial |
| `components/dashboard/<codigo>/app.js` | Telas do usuário |
| `lib/validation/<codigo>.js` | Validações da role |
| `lib/api/<codigo>.js` | Regras (`acoes`, `bloqueio`, `feito`) e dados fictícios |
| `dashboard-adm/modulos/<codigo>.js` | Telas da role na ADM |
| `app/adm/contratos/`, `app/adm/mensagens/`, `app/adm/termos/` | Módulos da ADM com página própria: Contratos, Mensagens ADM Interno e Termos |
| `app/suporte/` | Suporte, do usuário e da ADM |
| `components/modulos-adm/`, `styles/modulos-adm/` | O que os módulos da ADM com página própria dividem entre si |
| `api/` | Sincronização no site da Vercel (cadastros, testes e balões) |
| `prototipo/contas-demo.js` | Conta demo da role (botão Quem sou eu) |
| `styles/kit/` e `lib/kit/` | O Design Kit: estilos e funções |
| `app/kit/` | As páginas do Design Kit |

Role nova nasce pelo gerador, que copia o módulo modelo (`starter-modulo/`) e registra tudo:

```
node scripts/criar-modulo.mjs --codigo <codigo> --nome "<Nome>" --sigla <SIGLA> --simular
node scripts/criar-modulo.mjs --codigo <codigo> --nome "<Nome>" --sigla <SIGLA>
```

## 4. Montar a tela do usuário

As telas são as mesmas em todas as roles, na mesma ordem. Só mudam os dados.

| Tela | Endereço | Peças |
| :--- | :--- | :--- |
| Convite | `#/` | `LS.convite.entrada`, `LS.ui.boasVindas` |
| Criar conta e entrar | `#/criar-conta`, `#/entrar` | `LS.ui.criarConta`, `LS.ui.entrar` |
| Etapa | `#/cadastro/<etapa>` | `LS.ui.progresso`, `LS.ui.formEtapa`, `LS.campos.secao` |
| Resumo e envio | `#/resumo` | `LS.ui.resumoTitulo`, `LS.ui.resumoBloco`, `LS.ui.resumoEnvio` |
| Área de trabalho | `#/area` | `LS.ui.areaTrabalho` |
| Meu cadastro | `#/ver-cadastro` | `LS.ui.fichaCadastro`, `LS.ui.blocosFicha` |
| Correção | `#/correcao` | `LS.ui.correcaoFocada`, `LS.ui.correcaoResumo` |
| Mensagens e Suporte | `#/todas-mensagens`, `#/suporte` | `LS.ui.mensagensDaRole` |

1. Declare etapas e campos em `dados.js`. A primeira etapa é sempre `LS.cadastroBasico.etapa({ modulo: '<codigo>' })`. O kit desenha os campos.
2. Escreva as validações em `lib/validation/` e tudo o que muda um cadastro em `API.acoes`. Cada ação devolve `{ ok: true, cadastro }` ou `{ ok: false, erro }`.
3. Em `app.js`, junte as peças: cabeçalho (`LS.ui.topo`) mais conteúdo. As funções do kit devolvem HTML.
4. Botão leva `data-act="nome"` e é ligado uma vez com `LS.acao('nome', el => { ... })`. `LS.ir` troca de tela; `LS.render` redesenha.
5. Todo texto que vem de fora passa por `LS.esc`.
6. A pessoa só vê o próprio cadastro e as próprias mensagens. Toda tela tem como voltar.
7. Crie a conta demo completa da role em `PAPEIS` (`prototipo/contas-demo.js`).

## 5. Montar a tela no Dashboard ADM

A ADM é uma página só, dividida por todos os módulos. O arquivo da role desenha e chama a API; não guarda regra.

| Parte | Peça |
| :--- | :--- |
| Registro e rotas | `ADM.registrar` |
| Moldura e trilha | `ADM.shell`, `ADM.trilha` |
| GRID, busca e abas | `ADM.grade` |
| Quem ainda preenche | `ADM.preenchendo` |
| Células | `ADM.codNome`, `ADM.cel`, `LS.ui.selo` |
| Botões de ação | `ADM.gbGrade` |
| Ficha e documentos | `ADM.ficha`, `ADM.conferirDocs` |
| WhatsApp | `ADM.zap` |

No código, `ADM` é `LS.adm`.

1. Registre o módulo. O GRID abre em `#/<codigo>` e a ficha em `#/<codigo>/ficha/<protocolo>`.
2. Use as mesmas ações, na mesma ordem, em todas as linhas. O que não couber vai sozinho para **Mais...**.
3. Se o cargo nunca pode usar a ação, não mostre o botão. Se pode, mas ainda não é a hora, mostre sem cinza e passe `motivo`: o clique explica o bloqueio. Passe `feito` quando a ação já aconteceu.
4. Toda ação leva o prefixo da sigla (`vis-aprovar`), porque os módulos dividem a página.
5. O que não se desfaz pede `LS.confirmar`. Recusar e pedir ajuste sempre pedem o motivo.
6. Pendências da ADM vão no lembrete, com `API.lembrarAdm`.
7. Rode `npm run modulos:adm`.

## 6. Usar as peças do Design Kit

1. Procure a peça pelo nome na primeira página do Design Kit.
2. Copie a linha da caixa cinza, logo abaixo da amostra.
3. Troque só os dados. Não copie o CSS do kit para o seu módulo.
4. Peça só de estilo: use a classe (`.card`, `.btn azul`). Medida e cor sempre por `var(--ls-...)`.
5. Compare a sua tela com a amostra, no computador.

### Botões utilitários

São as ferramentas de teste do canto direito da tela. Os cinco são **obrigatórios em todo módulo**, novo ou antigo, feito por você ou pelo seu Claude. Veja em `?secao=utilitarios` e o passo a passo em `?secao=usar-utilitarios`. O módulo criado pelo gerador já vem com eles ligados: faltam só a conta demo e a área dos balões. O `npm test` falha se algum ficar de fora.

| Botão | Como se usa | O que o módulo precisa ter |
| :--- | :--- | :--- |
| Preencher | Um clique completa a parte atual do cadastro com dados fictícios | `podePreencher` e `preencher` em `LS.app` |
| Reiniciar | Clique e confirme: volta ao convite para testar outro cadastro | `podeReiniciar` e `reiniciar` em `LS.app` |
| Quem sou eu | Clique e escolha a role: entra na conta demo dela, sem senha | A role em `PAPEIS` (`prototipo/contas-demo.js`) |
| Testes | Abre o menu para criar e ver os testes da página | `data-testes` no `<body>` e os scripts de testes |
| Editar balões (menu Testes) | O gestor clica em um botão da tela, escreve o texto que o explica e salva | A área em `lib/baloes-textos.js`, com `travado: false` |

- O Preencher só aparece se `podeReiniciar` também for verdadeiro. Ele completa só o que falta e usa CPF de teste.
- O Quem sou eu fica sempre visível, em todas as telas, inclusive no cadastro. Ele vem junto com o Testes. Nunca esconda nem cubra.
- Para o Editar balões, carregue nesta ordem, depois do kit: `lib/baloes-textos.js` e `lib/kit/ls-baloes.js`. Depois do `app.js`: `prototipo/edicao-baloes.js` e, por último, `prototipo/botao-testes.js`.
- A área em `lib/baloes-textos.js` tem o mesmo nome do `data-testes`. A chave do texto é o `data-act` do botão. Botões com o mesmo `data-act` e textos diferentes ganham `data-balao="<nome>"`.
- Botões de dentro do "Mais...": em Editar balões, clique em "Mais..." e depois na ação. As ações e o editor ficam abertos juntos.
- Não crie outro botão de preencher ou de teste dentro do módulo.
- Balões aprovados pelo gestor: `npm run baloes:travar -- <codigo>`.

## 7. Criar e catalogar uma peça nova

Peça nova é exceção. Decida antes:

| Situação | O que fazer |
| :--- | :--- |
| A peça existe | Use como está |
| Existe parecida | Use com as opções dela, sem fazer cópia |
| Falta uma opção | Acrescente a opção na peça do kit, sem mudar quem já usa |
| Não existe | Mostre o desenho ao responsável pelo Design Kit e, com o OK, siga os passos |

1. **Estilo:** `styles/kit/componentes/<peca>.css`, com o import em `styles/kit/kit.css`. Só tokens `--ls-*`.
2. **Função:** `lib/kit/ls-cadastro.js` (usuário), `lib/kit/ls-campos.js` (campo) ou `dashboard-adm/componentes-adm.js` (só ADM). Recebe dados e devolve HTML, com `LS.esc` nos textos.
3. **Amostra:** seção `sec('<id>', 'Nome', 'Para que serve', amostra, 'linha para copiar')` em `app/kit/index.html`. A amostra chama a função de verdade, no tamanho real.
4. **Página:** ponha o id em `secoes` da página certa, em `app/kit/paginas.js`. Regra nova vira uma frase em `regras`.
5. **Guia:** só se o programador precisa ligar algo no módulo. Item em `GUIAS`, em `app/kit/guias-cadastro.js`.
6. **Teste:** `tests/paginas-kit.test.cjs` falha se a peça ficar sem página.

A peça só está pronta quando aparece no Design Kit. Outras coisas que também se catalogam:

| O que é novo | Onde |
| :--- | :--- |
| Cor, medida ou sombra | `styles/kit/tokens.css` (só se acrescenta) |
| Mensagem ou pop-up do portal | `LS.mensagensPadrao.catalogar`. Veja "Mensagem nova", logo abaixo |
| Termo | `lib/termos-cadastros.js`. O texto é do Jurídico |
| Balão que explica um botão | `lib/baloes-textos.js` |
| Imagem ou logo | `public/assets/` e a lista de Logos e imagens do Design Kit |

### Mensagem nova: sempre no módulo de mensagens

**Toda mensagem, carta, aviso ou pop-up novo com texto fixo entra em Mensagens ADM Interno.** É lá que o Armando muda o título e o texto, pelo código que aparece na tela. Texto escrito direto na tela ele não consegue editar.

| O que é | Onde cadastrar | Como mostrar |
| :--- | :--- | :--- |
| Mensagem ou carta do módulo | `LS.mensagensPadrao.catalogar('<codigo>', [...])`, em `dados.js` | `LS.mensagensPadrao.usar('<codigo>:<id>', { nome })` |
| Pop-up de aviso ou pergunta | Lista `popups` de `lib/mensagens-popups.js` | `LS.confirmar({ ...LS.popup('<id>', { nome }), sim, fn })` ou `LS.modal({ ...LS.popup('<id>'), botoes })` |
| Cartão de aviso fora de um módulo | Lista `avisos` de `lib/mensagens-popups.js` | `LS.mensagensPadrao.usar('avisos:<id>', { nome })` |

1. Dê um `id` que não se repete e não o troque depois de publicado: com outro id, vira outra mensagem, com outro código.
2. Preencha `titulo`, `texto`, `para` (quem recebe) e `quando` (em que momento). O dado que muda vai entre colchetes, como `[nome]`.
3. O arquivo com as mensagens precisa estar carregado em `dashboard-adm/index.html`. Sem isso, a ADM não vê a mensagem e ela fica sem código.
4. **O código é automático.** Depois do push na `main`, o GitHub grava o próximo número em `lib/mensagens-codigos.js`, com um commit próprio. Não escolha número, não edite esse arquivo e não rode nada. Até lá, a tela mostra um código provisório, de 4000 em diante.
5. Antes do seu próximo push, traga esse commit com `git pull --rebase origin main`.

Ficam de fora só o pop-up com formulário ou lista de dados e as ferramentas de teste. Mais detalhes em `?secao=mensagens-padrao`.

## 8. Corrigir um módulo que já existe

Para módulo começado ou terminado fora do padrão. Guia com exemplos: `?secao=corrigir-modulo`.
**Não refaça do zero e não troque só as cores.** Mantenha os textos, as regras e os dados que já funcionam.

1. Tire uma imagem de cada tela e anote o que ela faz.
2. Liste os erros, sem mudar nada: `npm run conferir -- <codigo>` ou `npm run conferir -- <pasta> --tudo`. ERRO está fora do padrão; AVISO precisa ser olhado. Anote o total de erros.
3. Mostre a lista e o plano antes de começar a mudar.
4. Carregue o kit na página e troque uma peça de cada vez, nesta ordem:

| O que está errado | Troque por |
| :--- | :--- |
| Cores e letras escritas no CSS | `var(--ls-...)` |
| Cabeçalho e Voltar próprios | `LS.ui.topo` |
| Botões, selos e avisos próprios | `.btn` e `LS.ui.selo` |
| Pop-up, `alert` e `confirm` | `LS.modal`, `LS.toast` e `LS.confirmar` |
| Campos e formulário próprios | `LS.campos.secao` e `LS.ui.formEtapa` |
| Tabela e ficha da ADM | `ADM.grade`, `ADM.gbGrade` e `ADM.ficha` |
| Mensagens e carta próprias | `LS.mensagem` e `LS.ui.mensagensDaRole` |

5. Leve para `API.acoes` e `API.bloqueio` a regra que estiver dentro da tela, sem mudar o que ela decide.
6. Apague só o CSS e as funções que ninguém mais usa. Tela, botão ou texto só sai com aviso ao responsável pelo projeto.
7. Rode o comando de novo. **Módulo novo: 0 erros. Módulo antigo: o total nunca pode aumentar, e cada entrega corrige uma parte.** Depois compare com as imagens do começo e com o Design Kit: o comando não vê desenho.

Corrija só o seu módulo.

## 9. Regras do design

Cópia de `app/kit/index.html?secao=regras`. Se houver diferença, vale o Design Kit.

- Antes de criar qualquer tela, procure a peça no Design Kit (`app/kit/index.html`). Se ela existe, use; não faça outra parecida.
- O documento ou PDF do Armando diz O QUE a tela tem: campos, textos, ordem e regras. O Design Kit diz COMO ela é. Se o desenho do PDF for diferente, siga o Design Kit.
- No início, faça só as telas de computador (1280, 1440 e 1920 px). Versão de celular só quando o Armando pedir.
- O visual muda no kit (`styles/kit/` e `lib/kit/`), nunca dentro de um módulo. Mudar uma peça do kit muda as telas de todos: avise antes o responsável pelo Design Kit.
- Peça de design que vai ser reusada precisa estar no Design Kit antes de ser entregue.
- Textos em português do Brasil, curtos e diretos. Dados de exemplo são sempre fictícios.

### Cores, letras e medidas (`app/kit/index.html?secao=fundamentos`)

- Cor, letra, canto e sombra saem dos tokens `--ls-*` de `styles/kit/tokens.css`. Nunca escreva o código da cor.
- A fonte é Poppins (`--ls-fonte`), com os pesos 400, 500, 600, 700 e 800.
- Token novo só se acrescenta. Nunca renomeie token nem classe do kit.

### Marca, cabeçalho e Home (`app/kit/index.html?secao=marca`)

- Toda tela usa `LS.ui.topo`, com o link ← Voltar para home e o coração do tutorial.
- Imagem fica em `public/assets/` e entra por `LS.asset`. Nunca em base64.

### Botões, selos e avisos (`app/kit/index.html?secao=botoes-avisos`)

- Vermelho é a ação principal do usuário; azul, ação da ADM; verde, aprovar ou concluir; contorno, sair ou ação secundária.
- Se o cargo nunca pode usar o botão, não mostre. Se pode, mas ainda não é a hora, mostre e explique o motivo no clique.
- Os botões utilitários (Preencher, Reiniciar, Quem sou eu, Testes e Editar balões) são obrigatórios em todo módulo e são sempre os da pasta `prototipo/`. Nunca faça outro parecido.
- O Quem sou eu fica sempre visível, em todas as telas. Nunca esconda nem cubra.

### Pop-ups, cartas e avisos rápidos (`app/kit/index.html?secao=pop-ups`)

- Todo pop-up usa `LS.modal`. Nunca use `<dialog>`, `alert` ou `confirm`, nem monte a caixa à mão.
- Pop-up com dois botões ou mais: sair (Cancelar, Fechar, Voltar) fica à ESQUERDA; confirmar (Enviar, Aprovar, Salvar, Continuar) fica à DIREITA. O `LS.modal` já separa sozinho.
- O botão de sair é sempre branco com contorno azul (`contorno`). Vermelho, azul e verde são só para confirmar.
- O [X] é sempre o de `LS.botaoFechar`: quadrado de 36 px, cinza claro, no canto de cima à direita.
- Ação que não se desfaz pede confirmação com `LS.confirmar`.

### Login e entrada (`app/kit/index.html?secao=login-entrada`)

- O login é um só: `LS.ui.loginPortal`. A entrada dos cadastros usa `LS.ui.boasVindas` e `LS.ui.criarConta`.

### Formulários e etapas (`app/kit/index.html?secao=formularios`)

- Campo se declara em dados e o kit desenha (`LS.campos`). Erro é contorno vermelho e uma frase curta embaixo.
- Cidade e bairro são lista com busca, com várias escolhas.
- A pessoa faz o cadastro completo de uma vez.

### Resumo, correção e situação (`app/kit/index.html?secao=resumo-correcao`)

- O resumo abre com o título "Confira seus dados e envie seu cadastro abaixo", sem subtítulo nem botão no topo.
- Os termos ficam no fim do resumo. O que já foi aceito vem marcado, mas pode ser desmarcado.

### Área de trabalho e mensagens (`app/kit/index.html?secao=area-trabalho`)

- A área de trabalho é igual em todas as roles (`LS.ui.areaTrabalho`), com o botão TODAS AS MENSAGENS.
- As mensagens usam o chat de `UI.mensagensDaRole`. A ADM só lê e não vê conversa entre duas pessoas.

### ADM e GRID (`app/kit/index.html?secao=grid-adm`)

- GRID da ADM usa `ADM.grade` e `ADM.gbGrade`, sem pulso e sem cinza. O que não cabe na linha vai sozinho para Mais...
- O azul suave mostra o botão que o gestor já clicou. Abrir e Mais... têm cor fixa e nunca mudam.
- Regra de negócio fica em `lib/api/<módulo>.js`. A tela só desenha.

## 10. Antes de entregar

- [ ] Uma instrução por linha, sem código compactado.
- [ ] Teste do módulo em `tests/<codigo>.test.cjs`, a partir de `tests/starter-modulo.test.cjs`.
- [ ] `npm test` e `npm run verify:all` sem erro.
- [ ] `npm run conferir -- <codigo>`: módulo novo com 0 erros; módulo antigo sem aumentar o total.
- [ ] Navegador: o fluxo do usuário, a ADM e a ficha, no computador (1280, 1440 e 1920), sem erro no console. Celular só se o Armando pediu.
- [ ] Peça nova aparece no Design Kit.
- [ ] Mensagem ou pop-up novo aparece em Mensagens ADM Interno (seção 7).
- [ ] Mudança no kit em commit separado, com o responsável pelo Design Kit avisado antes.
- [ ] Na entrega, diga o que mudou, o que testou e o que ficou de fora.

### Publicar

O push é direto na `main`, sem PR, e vale para todos os módulos. Como ninguém revisa antes, um erro chega na hora para todos.

1. Faça o commit só dos seus arquivos.
2. Traga o que os outros publicaram: `git pull --rebase origin main`. Em conflito, mantenha o seu trabalho e o dos outros; na dúvida, pergunte a quem fez. Se foi em `lib/modulos.js` ou `dashboard-adm/index.html`, rode `npm run modulos:adm`.
3. Rode `npm test` e `npm run verify:all` de novo, já com tudo junto. Com erro, não publique.
4. Rode `git push origin main`. **Nunca use push forçado.**

IA só faz commit ou push quando a pessoa que está usando pedir.
