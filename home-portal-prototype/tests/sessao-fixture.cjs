/* Sessão SuperADM usada pelos testes da visão ADM.
   Gera o mesmo token que o login grava (lib/auth/sessao.js), a partir da senha de teste
   (variável LS_ADM_SENHA ou, enquanto existir, a credencial demo do protótipo). */
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const CHAVE = 'ls-homepage-sessao-v2';

function senhaDeTeste() {
  if (process.env.LS_ADM_SENHA) return process.env.LS_ADM_SENHA;
  const fonte = fs.readFileSync(path.join(__dirname, '..', 'lib', 'auth', 'sessao.js'), 'utf8');
  const demo = /const demo = Object\.freeze\(\{[^}]*senha: '([^']+)'/.exec(fonte);
  if (!demo) throw new Error('Defina LS_ADM_SENHA para os testes da ADM (credencial demo ausente).');
  return demo[1];
}

function sessaoAdm() {
  const token = crypto.createHash('sha256').update('ls-sessao-v2:' + senhaDeTeste(), 'utf8').digest('hex');
  return JSON.stringify({ id: 'gestor', role: 'SUPERADM', token });
}

function autenticarAdm(window) {
  window.localStorage.setItem(CHAVE, sessaoAdm());
}

// Uma conta por navegador (17/12/2026): quando o teste copia o localStorage de outra página antes dos scripts,
// simula quem entrou por último. Na ADM, o gestor; numa página de cadastro com sessão, o usuário daquele cadastro.
function simularEntrada(window, rel) {
  const ls = window.localStorage;
  ls.removeItem('ls-conta-ativa-v1');
  const sessoes = [];
  for (let i = 0; i < ls.length; i++) {
    const k = ls.key(i);
    if (!/:sessao$/.test(k)) continue;
    try {
      if (JSON.parse(ls.getItem(k))?.email) sessoes.push(k);
    } catch (e) {
      /* sessão ilegível: ignora */
    }
  }
  if (String(rel).startsWith('dashboard-adm')) sessoes.forEach(k => ls.removeItem(k));
  else if (sessoes.length) ls.removeItem(CHAVE);
}

// Captação de imóveis (Lojas Comerciais e Captar Imóvel): entra como uma conta da semente de Corretores ou Líderes,
// sem carregar esses módulos. 'ADM' = SuperADM; '' = visitante.
const PESSOAS = {
  'CRT-0001': ['Mariana Alves Ribeiro', 'ativo', 'LID-0001'],
  'CRT-0002': ['Rafael Martins Vieira', 'ativo', 'LID-0001'],
  'CRT-0018': ['Thiago Nogueira Prado', 'pendente', ''],
  'LID-0001': ['Marcelo Tavares Lima', 'ativo'],
  'LID-0002': ['Renata Lopes Andrade', 'verificado'],
  'ADV-0105': ['Advogado de exemplo', 'ativo']
};
const NS = { CRT: 'ls-corretores-v1', LID: 'ls-lideres-v1', ADV: 'ls-advogados-v2' };
function entrarNaCaptacao(window, id) {
  const ls = window.localStorage;
  const email = reg => reg.toLowerCase() + '@example.invalid';
  for (const [sigla, ns] of Object.entries(NS)) {
    ls.removeItem(ns + ':sessao');
    ls.setItem(ns + ':cadastros', JSON.stringify(Object.entries(PESSOAS).filter(([reg]) => reg.startsWith(sigla)).map(([reg, [nome, status, lider]]) =>
      ({ id: reg, status, lider_id: lider, d: { nome_completo: nome, email: email(reg) } }))));
  }
  ls.removeItem(CHAVE);
  if (id === 'ADM') autenticarAdm(window);
  else if (id) ls.setItem(NS[id.split('-')[0]] + ':sessao', JSON.stringify({ email: email(id), reg: id }));
}
// Conta que abre cada rota nos testes que passeiam por todas as telas. undefined = continua a conta atual.
function contaDaRota(rota) {
  if (/^adm|^imovel\/LJ-00(95|98)/.test(rota)) return 'ADM';
  return /^(|nova|mensagens|imovel\/.*)$/.test(rota) ? 'CRT-0001' : undefined;
}

module.exports = { entrarNaCaptacao, contaDaRota, PESSOAS, autenticarAdm, sessaoAdm, simularEntrada, CHAVE };
