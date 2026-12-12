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

module.exports = { autenticarAdm, sessaoAdm, CHAVE };
