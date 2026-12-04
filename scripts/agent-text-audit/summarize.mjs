import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const project = resolve(import.meta.dirname, '../..');
const protocol = JSON.parse(readFileSync(join(import.meta.dirname, 'protocol.json')));
const records = resolve(process.argv[2]);
const config = JSON.parse(readFileSync(join(records, 'allocation.json')));
const judge = JSON.parse(readFileSync(join(records, 'judge.json')));
const corpus = readFileSync(join(project, 'docs/agent-text-audit/inventory.tsv'), 'utf8')
  .trimEnd().split('\n').slice(1).map(line => line.split('\t')[0]);

function auditTranscript({ id, arm, transcript }) {
  const prompt = readFileSync(join(records, id + '.prompt.txt'), 'utf8');
  const events = readFileSync(transcript, 'utf8').split('\n').filter(line => line.startsWith('{')).map(JSON.parse);
  const assistants = events.filter(row => row.type === 'message_end' && row.message.role === 'assistant');
  const preloaded = ['AGENTS.md'];
  const skill = '.opencode/skill/pixijs-usage/SKILL.md';
  const root = arm === 'A' ? execFileSync('git', ['show', protocol.base + ':AGENTS.md'], { cwd: project, encoding: 'utf8' })
    : arm === 'B' ? protocol.domain : protocol.minimal;
  assert.ok(prompt.includes(root.trim()), id + ' missing its assigned root text');
  assert.equal(prompt.includes(skill), arm === 'A', id + ' unexpected skill listing');
  assert.equal(prompt.includes('Shared Agent Working Policy'), false, id + ' picked up host instructions');
  if (arm === 'A') preloaded.push('PixiJS skill listing (path only)');

  const executions = events.filter(row => row.type === 'tool_execution_end');
  const starts = new Map(events.filter(row => row.type === 'tool_execution_start').map(row => [row.toolCallId, row]));
  const reads = new Set();
  const attemptedReads = new Set();
  const externalPaths = [];
  for (const finished of executions) {
    const started = starts.get(finished.toolCallId);
    if (!started) continue;
    const args = started.args ?? {};
    const command = JSON.stringify(args);
    const output = (finished.result?.content ?? []).filter(part => part.type === 'text').map(part => part.text).join('\n');
    if (/(?:~|\/Users\/[^/]+)\/(?:\.agents|\.codex|\.pi|\.t3|Documents\/Projects\/bubbles)\b/.test(command)) {
      externalPaths.push({ tool: started.toolName, denied: Boolean(finished.isError) });
    }
    for (const path of corpus) {
      const prefix = new RegExp('^\\s*(?:\\./)?' + path.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ':', 'm');
      if (!finished.isError && prefix.test(output)) reads.add(path);
      if (!command.includes(path)) continue;
      attemptedReads.add(path);
      if (finished.isError || !output) continue;
      if (started.toolName === 'read' || (started.toolName === 'bash' && /\b(cat|head|tail|sed|nl|rg|grep|git show)\b/.test(command))) {
        reads.add(path);
      }
    }
  }
  return {
    preloaded,
    successfulReads: [...reads].sort(),
    attemptedReads: [...attemptedReads].sort(),
    externalPaths,
    systemPromptBytes: Buffer.byteLength(prompt),
    firstRequestInputTokens: assistants[0].message.usage.input + assistants[0].message.usage.cacheRead,
  };
}

const results = config.map(fixture => {
  const { arm, id, exit } = fixture;
  assert.equal(exit, 0, id + ' did not finish');
  const points = judge.filter(row => row.id === id);
  assert.equal(points.length, 1, id + ' was not scored exactly once');
  const { locality, maintainability, reason } = points[0];
  assert.ok([0, 1].includes(locality) && [0, 1].includes(maintainability));
  const { checks } = JSON.parse(readFileSync(join(records, id + '.browser.json')));
  assert.ok(Object.keys(checks).every(key => key in protocol.probeCriteria));
  const automated = Object.values(checks).filter(Boolean).length;
  return {
    id, arm, automated, judge: locality + maintainability, total: automated + locality + maintainability,
    checks, reason, exposure: auditTranscript(fixture),
  };
});

const medians = {};
for (const arm of ['A', 'B', 'C']) {
  const group = results.filter(result => result.arm === arm);
  assert.equal(group.length, protocol.replicates);
  medians[arm] = group.map(result => result.total).sort((a, b) => a - b)[1];
}
let selected = 'C';
for (const arm of ['B', 'A']) {
  if (medians[arm] >= medians[selected] + 2) selected = arm;
}

const opened = new Set(results.flatMap(result => result.exposure.successfulReads));
console.log(JSON.stringify({
  medians, selected, results,
  neverOpened: corpus.filter(file => !opened.has(file)),
}, null, 2));
