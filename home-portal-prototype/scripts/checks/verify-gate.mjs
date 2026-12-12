/* Gate de Verificacao Deterministico (custo zero de tokens).
   Valida sintaxe JS, limite de 160 chars, segredos/credenciais, arquivos proibidos no Git,
   padrao de titulos e lista exatamente os .md alterados para a regra da ultima linha.
   Uso:
     node scripts/checks/verify-gate.mjs
     node scripts/checks/verify-gate.mjs --modulo lideres
     node scripts/checks/verify-gate.mjs --release
     node scripts/checks/verify-gate.mjs --all      (confere todos os arquivos rastreados, como o --release, sem exigir branch)
   Sem nada alterado (ex.: na main logo depois de um pull), o gate confere todos os arquivos rastreados:
   um resultado "0 arquivos conferidos" seria um falso verde. */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sincronizarModulosAdm } from '../sincronizar-modulos-adm.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..', '..');

const args = process.argv.slice(2);
const isRelease = args.includes('--release');
const pedirTudo = args.includes('--all');
const modIdx = args.indexOf('--modulo');
const targetModulo = modIdx !== -1 ? args[modIdx + 1] : null;

const errors = [];
const warnings = [];

try {
  sincronizarModulosAdm();
} catch (erro) {
  errors.push(erro.message);
}

function git(cmdArgs) {
  return execFileSync('git', cmdArgs, { cwd: ROOT, encoding: 'utf8' }).trim();
}

function walkJsFiles(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', '.git', '.artifacts', 'docs', 'public'].includes(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkJsFiles(full, out);
    else if (/\.(js|cjs|mjs)$/.test(entry.name)) out.push(path.relative(ROOT, full).replace(/\\/g, '/'));
  }
  return out;
}

// 1. Branch atual e arquivos alterados
const branch = git(['rev-parse', '--abbrev-ref', 'HEAD']);
if (isRelease && branch === 'main') {
  errors.push('Voce esta na branch main. Trabalhe em uma branch propria antes de publicar/abrir PR.');
}

const statusLines = git(['status', '--porcelain', '--untracked-files=all']).split(/\r?\n/).filter(Boolean);
const changedFiles = statusLines.map(l => l.slice(3).trim().replace(/^"|"$/g, '').split(' -> ').pop());
let diffBranchFiles = [];
try {
  diffBranchFiles = execFileSync('git', ['diff', '--name-only', 'main...HEAD'], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
    .trim()
    .split(/\r?\n/)
    .filter(Boolean);
} catch {
  // Sem base comum com a main (ou sem main): confere todos os arquivos rastreados em vez de não conferir nada.
  warnings.push('Sem base comum com a main: o gate conferiu todos os arquivos rastreados.');
  diffBranchFiles = git(['ls-files']).split(/\r?\n/).filter(Boolean);
}
const semAlteracao = !changedFiles.length && !diffBranchFiles.length;
const checarTudo = isRelease || pedirTudo || semAlteracao;
const rastreados = checarTudo ? git(['ls-files']).split(/\r?\n/).filter(Boolean) : [];
const allTouched = Array.from(new Set([...changedFiles, ...diffBranchFiles, ...rastreados]));

// 2. Arquivos proibidos no Git (segredos, artifacts, referencia local)
for (const rel of allTouched) {
  if (/^\.env($|\.(?!example$))/.test(path.basename(rel))) {
    errors.push(`Arquivo sensivel detectado no Git: ${rel}`);
  }
  if (rel.startsWith('.artifacts/') || rel.startsWith('docs/referencia-local/')) {
    errors.push(`Arquivo local/temporario nao deve ser versionado: ${rel}`);
  }
}

// 3. Verificacao de sintaxe JS (node --check)
const jsToCheck = checarTudo
  ? walkJsFiles(ROOT)
  : allTouched.filter(f => /\.(js|cjs|mjs)$/.test(f) && fs.existsSync(path.join(ROOT, f)));

for (const rel of jsToCheck) {
  try {
    execFileSync(process.execPath, ['--check', path.join(ROOT, rel)], { stdio: 'pipe' });
  } catch (err) {
    errors.push(`Erro de sintaxe JS em ${rel}: ${(err.stderr || err.message).toString().trim().split('\n')[0]}`);
  }
}

// 4. Padroes de qualidade e busca de segredos nos arquivos modificados
const SECRET_PATTERNS = [
  { name: 'Chave privada PEM', re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  { name: 'Token GitHub', re: /\bgh[pousr]_[A-Za-z0-9_]{20,}\b/ },
  { name: 'Chave API OpenAI/Anthropic', re: /\bsk-(?:ant-)?[A-Za-z0-9_-]{24,}\b/ },
  { name: 'JWT/Supabase key', re: /\beyJhbGciOi[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}/ }
];

const CODE_PREFIXES = ['components/', 'lib/', 'dashboard-adm/', 'app/', 'prototipo/', 'api/', 'testes/', 'scripts/', 'starter-modulo/'];

for (const rel of allTouched) {
  const full = path.join(ROOT, rel);
  if (!fs.existsSync(full) || fs.statSync(full).isDirectory()) continue;
  if (!/\.(js|cjs|mjs|html|css|json|md|py)$/.test(rel)) continue;
  const content = fs.readFileSync(full, 'utf8');

  // Segredos
  if (!rel.endsWith('verify-gate.mjs') && !rel.endsWith('pre-tool-guard.mjs')) {
    for (const pat of SECRET_PATTERNS) {
      if (pat.re.test(content)) errors.push(`Possivel segredo (${pat.name}) encontrado em ${rel}`);
    }
  }

  // Regras especificas de codigo dos modulos (ERROS-E-APRENDIZADOS #1 e #5)
  if (/\.(js|cjs|mjs)$/.test(rel) && CODE_PREFIXES.some(p => rel.startsWith(p))) {
    const lines = content.split(/\r?\n/);
    const longLines = [];
    const badDashLines = [];
    lines.forEach((line, idx) => {
      if (line.length > 165) longLines.push(idx + 1);
      if (/PARTE\s+\d+\s+[–-]/.test(line)) badDashLines.push(idx + 1);
    });
    if (longLines.length > 0) {
      warnings.push(`${rel}: ${longLines.length} linha(s) acima de 165 chars (ex.: L${longLines.slice(0, 5).join(', L')})`);
    }
    if (badDashLines.length > 0) {
      errors.push(`${rel}: titulo fora do padrao 'PARTE N · NOME' (usou traco) em L${badDashLines.join(', L')}`);
    }
  }
}

// 4b. Cores do kit so pelos tokens (11/12/2026): nenhum hex no CSS do kit fora de tokens.css.
//     Imagens embutidas (url(...)) e comentarios ficam de fora. Mudou a cor? Mude o token em styles/kit/tokens.css.
const KIT_CSS = [path.join(ROOT, 'styles/kit/kit.css'), ...fs.readdirSync(path.join(ROOT, 'styles/kit/componentes'))
  .filter(f => f.endsWith('.css')).map(f => path.join(ROOT, 'styles/kit/componentes', f))];
for (const full of KIT_CSS) {
  const rel = path.relative(ROOT, full).replace(/\\/g, '/');
  const lines = fs.readFileSync(full, 'utf8').replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' ')).split(/\r?\n/);
  const comHex = [];
  lines.forEach((line, idx) => {
    if (/#[0-9A-Fa-f]{3,8}\b/.test(line.replace(/url\([^)]*\)/g, ''))) comHex.push(idx + 1);
  });
  if (comHex.length) errors.push(`${rel}: cor hex fora de tokens.css em L${comHex.slice(0, 8).join(', L')} (use var(--ls-*))`);
}

// 5. Conferencia de documentacao e lista exata de .md alterados
const mdTouched = [...changedFiles, ...diffBranchFiles].filter(f => f.endsWith('.md')).sort();
const moduleCodeTouched = !checarTudo && allTouched.some(f => CODE_PREFIXES.some(p => f.startsWith(p)) || f.startsWith('app/'));
if (moduleCodeTouched && !mdTouched.includes('docs/HANDOFF.md')) {
  warnings.push('Codigo de modulo alterado sem atualizar docs/HANDOFF.md.');
}

// Saida resumida e objetiva
const escopo = checarTudo ? 'todos os arquivos' + (semAlteracao && !isRelease && !pedirTudo ? ' (nada alterado)' : '') : 'arquivos alterados';
console.log(`=== VERIFY GATE (${isRelease ? 'RELEASE' : 'DEV'}) | branch=${branch} | ${escopo}${targetModulo ? ' | modulo=' + targetModulo : ''} ===`);
console.log(`Arquivos JS validados: ${jsToCheck.length} | Erros: ${errors.length} | Avisos: ${warnings.length}`);

if (errors.length) {
  console.log('\n[ERROS BLOQUEANTES]');
  errors.forEach(e => console.log(`  - ${e}`));
}
if (warnings.length) {
  console.log('\n[AVISOS]');
  warnings.forEach(w => console.log(`  - ${w}`));
}
if (mdTouched.length) {
  console.log(`\nArquivos .md alterados nesta branch: ${mdTouched.join(', ')}`);
}

process.exit(errors.length > 0 ? 1 : 0);
