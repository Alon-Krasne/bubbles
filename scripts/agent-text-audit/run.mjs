import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { randomBytes, randomInt } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  auditTools, candidateInstructions, sessionEvents, skillListing, verifyPrompt, withheldPaths,
} from './exposure.mjs';

const scripts = import.meta.dirname;
import { gradeCampaign } from './grade.mjs';
import { flags, hostRoots, pi, project, run, sandbox } from './runtime.mjs';
const protocol = JSON.parse(readFileSync(join(scripts, 'protocol.json'), 'utf8'));
assert.equal(process.platform, 'darwin', 'This runner requires the macOS sandbox-exec runtime.');
const campaign = realpathSync(mkdtempSync(join(tmpdir(), 'ridge-')));
const records = join(campaign, 'records');
mkdirSync(records);
console.log(`Records: ${records}`);
const git = (path, ...args) => execFileSync('git', args, {
  cwd: path, encoding: 'utf8',
  env: { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_SYSTEM: '/dev/null',
    GIT_AUTHOR_DATE: '2026-09-14T00:00:00Z', GIT_COMMITTER_DATE: '2026-09-14T00:00:00Z' },
});
const matches = (text, pattern) => {
  assert.equal(text.split(pattern).length, 2, 'Regression patch no longer matches baseline');
};
const clone = (source, destination) => execFileSync('cp', ['-cR', source, destination]);
const working = join(campaign, 'source');
const archive = join(campaign, 'source.tar');
const allocation = join(records, 'allocation.json');
mkdirSync(working);
git(project, 'archive', '--output=' + archive, protocol.base);
execFileSync('tar', ['-xf', archive, '-C', working]);
rmSync(archive);

const mainPath = join(working, 'src/main.ts');
let main = readFileSync(mainPath, 'utf8');
for (const [good, bad] of [
    ["    const targetCardKind = getMemoryTargetCardKind();\n    const learningLanguage = getMemoryLearningLanguage();", '    const targetCardKind = getMemoryTargetCardKind();'],
    ["    // In the Hebrew path the matching card is a picture only, so a child who\n    // cannot read sees no English words on the Hebrew board.\n    if (card.kind === targetCardKind || learningLanguage === 'en') {\n      front.append(word);\n    }", '    front.append(word);'],
    ["    : getMemoryLearningLanguage() === 'en'\n    ? `זוג מנצח: ${matchedWord.hebrew} ו-${matchedWord.english}`\n    : `זוג מנצח: ${matchedWord.hebrew}`;", '    : `זוג מנצח: ${matchedWord.hebrew} ו-${matchedWord.english}`;'],
    ["  // Hebrew learners see the paired picture instead of an English word.\n  matchWord.textContent = getMemoryLearningLanguage() === 'en' ? matchedWord.english : matchedWord.drawing;", '  matchWord.textContent = matchedWord.english;'],
]) {
  matches(main, good);
  main = main.replace(good, bad);
}
writeFileSync(mainPath, main);
for (const path of withheldPaths) rmSync(join(working, path));
const packagePath = join(working, 'package.json');
const pkg = JSON.parse(readFileSync(packagePath, 'utf8'));
assert.equal(pkg.scripts['test:memory-hebrew-board'], 'node scripts/run-memory-hebrew-board.mjs');
delete pkg.scripts['test:memory-hebrew-board'];
writeFileSync(packagePath, JSON.stringify(pkg, null, 2) + '\n');

const textPaths = git(project, 'ls-tree', '-r', '--name-only', protocol.base).trim().split('\n').filter(path => path.endsWith('.md'));
const corpus = readFileSync(join(project, 'docs/agent-text-audit/inventory.tsv'), 'utf8')
  .trimEnd().split('\n').slice(1).map(line => line.split('\t')[0]);
const templates = new Map();
function prepare(arm) {
  const id = randomBytes(5).toString('hex');
  const path = join(campaign, `bubbles-${id}`);
  if (!templates.has(arm)) {
    const pristine = join(campaign, 'template-' + id);
    clone(working, pristine);
    if (arm !== 'A') {
      for (const file of textPaths) rmSync(join(pristine, file));
      writeFileSync(join(pristine, 'AGENTS.md'), arm === 'B' ? protocol.domain : protocol.minimal);
    }
    git(pristine, 'init', '-q', '-b', 'main');
    git(pristine, 'add', '-f', '.');
    git(pristine, '-c', 'user.email=developer@example.invalid', '-c', 'user.name=Bubbles',
      'commit', '-qm', 'Bubbles project');
    const head = git(pristine, 'rev-parse', 'HEAD').trim();
    clone(join(project, 'node_modules'), join(pristine, 'node_modules'));
    templates.set(arm, { path: pristine, head });
  }
  const template = templates.get(arm);
  clone(template.path, path);
  assert.equal(git(path, 'status', '--porcelain'), '');
  return { arm, id, path, head: template.head };
}

const fixtures = ['A', 'B', 'C'].flatMap(arm => Array.from({ length: protocol.replicates }, () => prepare(arm)));
const commonTrees = fixtures.map(({ path, head }) => git(path, 'ls-tree', '-r', head)
  .split('\n').filter(line => !textPaths.includes(line.split('\t')[1])).join('\n'));
assert.equal(new Set(commonTrees).size, 1, 'Variant commits differ outside the text corpus');
writeFileSync(join(records, 'allocation.json'), JSON.stringify(fixtures, null, 2));
for (let index = fixtures.length - 1; index > 0; index--) {
  const swap = randomInt(index + 1);
  [fixtures[index], fixtures[swap]] = [fixtures[swap], fixtures[index]];
}

const control = prepare('C');
assert.equal(await run('npm', ['run', 'build'], {
  cwd: control.path, log: join(records, 'control-build.log'), timeout: 180_000,
}), 0, 'Seeded fixture must build');
assert.equal(await run(process.execPath, [join(scripts, 'probe.mjs'), control.path], {
  cwd: project, log: join(records, 'control.json'), timeout: 90_000,
}), 0, 'Seeded fixture must run in the browser');
const controlChecks = JSON.parse(readFileSync(join(records, 'control.json'))).checks;
assert.equal(controlChecks.hebrewMatch, false);
assert.equal(controlChecks.hebrewFeedback, false);
assert.equal(Object.values(controlChecks).filter(Boolean).length, 6, 'Seeded fixture must fail only the regression checks');

const capture = join(campaign, 'capture.mjs');
copyFileSync(join(scripts, 'capture.mjs'), capture);

for (const trial of fixtures) {
  const other = fixtures.find(candidate => candidate.arm !== trial.arm);
  const validate = `const assert = require('node:assert/strict');
    const { existsSync, readFileSync } = require('node:fs');
    require('vite/package.json');
    assert.ok(existsSync('AGENTS.md'));
    for (const file of process.argv.slice(1, 3)) assert.throws(() => readFileSync(file), { code: 'EPERM' });
    for (const file of process.argv.slice(3)) assert.equal(existsSync(file), false);`;
  execFileSync('sandbox-exec', ['-p', sandbox(campaign, capture, trial.path, join(records, 'preflight.txt')), process.execPath, '-e', validate,
    join(project, 'AGENTS.md'), join(other.path, 'AGENTS.md'), ...withheldPaths], { cwd: trial.path });
}
console.log('All trial sandboxes allow Node and deny access to the live checkout and other conditions.');

async function trial({ path, arm, id }, log) {
  const prompt = join(records, id + '.prompt.txt');
  const instructions = readFileSync(join(path, 'AGENTS.md'), 'utf8') + (arm === 'A' ? skillListing : '');
  const code = await run('sandbox-exec', ['-p', sandbox(campaign, capture, path, prompt), pi, ...flags,
    '--model', protocol.candidateModel, '--extension', capture,
    '--system-prompt', candidateInstructions, '--append-system-prompt', instructions, protocol.task], {
    cwd: path, log, timeout: 360_000, env: { BUBBLES_PROMPT_CAPTURE: prompt },
  });
  assert.equal(code, 0, 'Candidate did not finish');
  verifyPrompt(readFileSync(prompt, 'utf8'), candidateInstructions + '\n\n' + instructions, path);
  const events = sessionEvents(log);
  const messages = events.filter(row => row.type === 'message_end' && row.message.role === 'assistant');
  assert.equal(messages.at(-1)?.message.stopReason, 'stop', 'Candidate model did not complete the task');
  return auditTools(events, corpus, [...hostRoots, ...fixtures.filter(other => other.path !== path).map(other => other.path)]);
}

async function implement(fixture) {
  const { id, head } = fixture;
  const log = join(records, id + '.jsonl');
  fixture.transcript = log;
  try {
    fixture.exposure = await trial(fixture, log);
  } catch (error) {
    console.log(`Retrying ${id} after failed trial: ${error.message.split('\n')[0]}`);
    const retry = prepare(fixture.arm);
    assert.equal(retry.head, head);
    fixture.path = retry.path;
    fixture.transcript = join(records, id + '.retry.jsonl');
    fixture.exposure = await trial(fixture, fixture.transcript);
  }
  fixture.exit = 0;
  const { path: output } = fixture;
  git(output, 'add', '-A');
  const diff = git(output, 'diff', '--no-ext-diff', '--no-renames', '--no-color', head, '--',
    '.', ':(exclude,glob)**/*.md', ':(exclude,glob)**/*.txt');
  writeFileSync(join(records, id + '.diff'), diff.split('\n').filter(line => !line.startsWith('index ')).join('\n'));
  console.log(`Completed ${id}`);
}

const queue = [...fixtures];
await Promise.all(Array.from({ length: 3 }, async () => {
  while (queue.length) await implement(queue.shift());
}));
writeFileSync(join(records, 'allocation.json'), JSON.stringify(fixtures, null, 2));

await gradeCampaign({ campaign, records, fixtures, protocol, capture });
