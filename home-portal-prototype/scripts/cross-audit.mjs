/* Auditoria Cruzada Automatizada entre Claude Code e OpenAI Codex (sem copiar/colar).
   Inclui trava rigida de no maximo 2 ciclos para evitar loops infinitos e gasto de creditos.
   Uso:
     node scripts/cross-audit.mjs --autor claude --modulo lideres
     node scripts/cross-audit.mjs --autor codex --modulo lideres
     node scripts/cross-audit.mjs --autor claude --modulo lideres --dry-run
     node scripts/cross-audit.mjs --reset */
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const AUDIT_DIR = path.join(ROOT, '.artifacts', 'audit');
const MAX_CYCLES = 2;

function parseArgs(argv) {
  const out = { autor: 'claude', modulo: '', effort: 'medium', modelo: 'sonnet', dryRun: false, reset: false };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--autor' && argv[i + 1]) out.autor = argv[++i].toLowerCase();
    else if (argv[i] === '--modulo' && argv[i + 1]) out.modulo = argv[++i];
    else if (argv[i] === '--effort' && argv[i + 1]) out.effort = argv[++i].toLowerCase();
    else if (argv[i] === '--modelo' && argv[i + 1]) out.modelo = argv[++i].toLowerCase();
    else if (argv[i] === '--dry-run') out.dryRun = true;
    else if (argv[i] === '--reset') out.reset = true;
  }
  return out;
}

function appendUsageLog(row) {
  const csvPath = path.join(AUDIT_DIR, 'usage-log.csv');
  if (!fs.existsSync(csvPath)) {
    fs.writeFileSync(csvPath, 'timestamp,branch,modulo,auditor,cycle,effort,tokens,report\n', 'utf8');
  }
  const line = [
    row.timestamp,
    row.branch,
    row.modulo || '-',
    row.auditor,
    row.cycle,
    row.effort,
    row.tokens || 'n/a',
    row.report
  ].join(',') + '\n';
  fs.appendFileSync(csvPath, line, 'utf8');
}

function git(cmdArgs) {
  try {
    return execFileSync('git', cmdArgs, { cwd: ROOT, encoding: 'utf8' }).trim();
  } catch {
    return '';
  }
}

function findLatestQaReport(modulo) {
  if (!modulo) return '(nenhum modulo especificado)';
  const dir = path.join(ROOT, '.artifacts', 'qa', modulo);
  if (!fs.existsSync(dir)) return '(nenhuma evidencia QA encontrada em .artifacts/qa/' + modulo + ')';
  const tags = fs.readdirSync(dir)
    .map(t => ({ tag: t, file: path.join(dir, t, 'report.json') }))
    .filter(x => fs.existsSync(x.file))
    .sort((a, b) => fs.statSync(b.file).mtimeMs - fs.statSync(a.file).mtimeMs);
  if (!tags.length) return '(nenhum report.json encontrado)';
  const data = JSON.parse(fs.readFileSync(tags[0].file, 'utf8'));
  return JSON.stringify({ tag: tags[0].tag, status: data.status, summary: data.summary, screenshots: data.screenshots }, null, 2);
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  fs.mkdirSync(AUDIT_DIR, { recursive: true });

  const branch = git(['rev-parse', '--abbrev-ref', 'HEAD']) || 'unknown';
  const safeBranch = branch.replace(/[^a-zA-Z0-9_-]/g, '_');
  const cycleFile = path.join(AUDIT_DIR, `cycle-${safeBranch}.json`);
  const reportFile = path.join(AUDIT_DIR, 'latest-audit.md');

  if (opts.reset) {
    if (fs.existsSync(cycleFile)) fs.unlinkSync(cycleFile);
    console.log(`[OK] Contador de ciclos resetado para a branch ${branch}.`);
    process.exit(0);
  }

  let state = { branch, cycle: 0, history: [] };
  if (fs.existsSync(cycleFile)) {
    state = JSON.parse(fs.readFileSync(cycleFile, 'utf8'));
  }

  if (state.cycle >= MAX_CYCLES) {
    console.error(`[TRAVA ANTI-LOOP] Branch '${branch}' ja atingiu o limite de ${MAX_CYCLES} ciclos de auditoria.`);
    console.error('Interrompa correcoes automaticas e apresente as divergencias ao responsavel para decisao.');
    process.exit(3);
  }

  const auditor = opts.autor === 'claude' ? 'codex' : 'claude';
  const diffStat = git(['diff', 'main...HEAD', '--stat']) || git(['status', '--short']);
  let diffFull = git(['diff', 'main...HEAD']);
  if (diffFull.length > 28000) {
    diffFull = diffFull.slice(0, 28000) + '\n\n[... DIFF TRUNCADO EM 28KB — inspecione os arquivos modificados diretamente ...]';
  }
  const qaSummary = findLatestQaReport(opts.modulo);

  const prompt = [
    `Voce e a IA auditora independente (${auditor.toUpperCase()}) revisando a branch '${branch}' (ciclo ${state.cycle + 1}/${MAX_CYCLES}).`,
    'Siga AGENTS.md em modo somente leitura, sem editar arquivos.',
    opts.modulo ? `Modulo em foco: ${opts.modulo} (leia docs/modulos/${opts.modulo}.md e docs/ERROS-E-APRENDIZADOS.md).` : 'Leia docs/ERROS-E-APRENDIZADOS.md.',
    '',
    '## Resumo das Alteracoes (git diff --stat)',
    diffStat || '(sem diff em relacao a main)',
    '',
    '## Ultima Evidencia Visual / QA',
    qaSummary,
    '',
    '## Diff',
    diffFull || '(nenhum diff encontrado)',
    '',
    'Responda em portugues com: Veredito (APROVADO ou AJUSTES NECESSARIOS) + lista numerada com [CRITICO], [MEDIO] ou [SUGESTAO] citando arquivo:linha.'
  ].join('\n');

  if (opts.dryRun) {
    const modelTag = auditor === 'claude' ? opts.modelo : 'gpt-6.2-sol';
    console.log(`[DRY-RUN] Autor=${opts.autor} -> Auditor=${auditor} (${modelTag} | effort=${opts.effort}) | Ciclo=${state.cycle + 1}/${MAX_CYCLES} | Prompt=${prompt.length} chars`);
    console.log(`Saida prevista: ${path.relative(ROOT, reportFile)}`);
    process.exit(0);
  }

  console.log(`Iniciando auditoria independente com ${auditor.toUpperCase()} (ciclo ${state.cycle + 1}/${MAX_CYCLES} | effort=${opts.effort})...`);

  let result;
  if (auditor === 'codex') {
    result = spawnSync(
      'codex',
      ['exec', '--ephemeral', '-s', 'read-only', '-c', `model_reasoning_effort="${opts.effort}"`, '-o', reportFile, '-'],
      { cwd: ROOT, input: prompt, encoding: 'utf8', shell: true, timeout: 240000 }
    );
  } else {
    result = spawnSync(
      'claude',
      ['-p', '--model', opts.modelo, '--effort', opts.effort, '--permission-mode', 'plan', '--max-turns', '5'],
      { cwd: ROOT, input: prompt, encoding: 'utf8', shell: true, timeout: 240000 }
    );
    if (result.status === 0 && result.stdout) {
      fs.writeFileSync(reportFile, result.stdout.trim() + '\n', 'utf8');
    }
  }

  if (result.status !== 0) {
    console.error(`[ERRO] Auditoria com ${auditor} falhou (exit=${result.status}).`);
    if (result.stderr) console.error(result.stderr.slice(0, 800));
    process.exit(1);
  }

  // Extrai tokens reportados no log (quando disponivel) e registra em usage-log.csv
  const combinedOut = `${result.stdout || ''}\n${result.stderr || ''}`;
  const tokMatch = combinedOut.match(/tokens used\s*[\r\n]+\s*([0-9.,]+)/i);
  const tokensUsed = tokMatch ? tokMatch[1].replace(/[.,]/g, '') : 'n/a';
  const nowIso = new Date().toISOString();

  state.cycle += 1;
  state.history.push({ cycle: state.cycle, auditor, effort: opts.effort, tokens: tokensUsed, timestamp: nowIso, report: path.relative(ROOT, reportFile) });
  fs.writeFileSync(cycleFile, JSON.stringify(state, null, 2), 'utf8');
  appendUsageLog({
    timestamp: nowIso,
    branch,
    modulo: opts.modulo,
    auditor,
    cycle: state.cycle,
    effort: opts.effort,
    tokens: tokensUsed,
    report: path.relative(ROOT, reportFile)
  });

  console.log(`[OK] Auditoria concluida (ciclo ${state.cycle}/${MAX_CYCLES} | effort=${opts.effort} | tokens=${tokensUsed}). Parecer salvo em: ${path.relative(ROOT, reportFile)}`);
}

main();
