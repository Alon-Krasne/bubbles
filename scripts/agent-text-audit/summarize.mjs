import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, realpathSync } from 'node:fs';
import { join, resolve } from 'node:path';
import {
  auditTools, candidateInstructions, judgeInstructions, median, sessionEvents, skillListing, verifyPrompt,
} from './exposure.mjs';

const project = resolve(import.meta.dirname, '../..');
const protocol = JSON.parse(readFileSync(join(import.meta.dirname, 'protocol.json')));
const records = realpathSync(process.argv[2]);
const readJson = name => JSON.parse(readFileSync(join(records, name), 'utf8'));
const config = readJson('allocation.json');
const judge = readJson('judge.json');
const labels = readJson('labels.json');
const corpus = readFileSync(join(project, 'docs/agent-text-audit/inventory.tsv'), 'utf8')
  .trimEnd().split('\n').slice(1).map(line => line.split('\t')[0]);

verifyPrompt(readFileSync(join(records, 'judge.prompt.txt'), 'utf8'), judgeInstructions, join(records, 'cedar'));
assert.ok(!sessionEvents(join(records, 'judge.jsonl')).some(row => row.type === 'tool_execution_start'));
assert.deepEqual(judge.map(row => row.id).sort(), Object.keys(labels).sort());

const fullRoot = execFileSync('git', ['show', protocol.base + ':AGENTS.md'], { cwd: project, encoding: 'utf8' });
const instructions = { A: fullRoot + skillListing, B: protocol.domain, C: protocol.minimal };

const results = config.map(fixture => {
  const { arm, id, path, transcript, exit } = fixture;
  assert.equal(exit, 0, id + ' did not finish');
  const label = Object.keys(labels).find(label => labels[label] === id);
  const { locality, maintainability, reason } = judge.find(row => row.id === label);
  assert.ok([0, 1].includes(locality) && [0, 1].includes(maintainability));
  const { checks } = readJson(id + '.browser.json');
  assert.ok(Object.keys(checks).every(key => key in protocol.probeCriteria));
  const automated = Object.values(checks).filter(Boolean).length;
  const reported = locality + maintainability;
  const quality = checks.hebrewMatch || checks.hebrewFeedback ? reported : 0;
  const scoredReason = quality === reported ? reason : 'Neither targeted browser probe passed. Judge quality points are zero under the preregistered rule.';

  const prompt = readFileSync(join(records, id + '.prompt.txt'), 'utf8');
  verifyPrompt(prompt, candidateInstructions + '\n\n' + instructions[arm], path);
  const events = sessionEvents(transcript);
  const exposure = auditTools(events, corpus, [project, ...config.filter(peer => peer.id !== id).map(peer => peer.path)]);
  const first = events.find(row => row.type === 'message_end' && row.message.role === 'assistant').message;
  return {
    label, id, arm, automated, judge: quality, total: automated + quality, checks, reason: scoredReason,
    exposure: {
      ...exposure,
      preloaded: arm === 'A' ? ['AGENTS.md', 'PixiJS skill listing (path only)'] : ['AGENTS.md'],
      systemPromptBytes: Buffer.byteLength(prompt),
      firstRequestInputTokens: first.usage.input + first.usage.cacheRead,
    },
  };
});

const medians = {};
for (const arm of ['A', 'B', 'C']) {
  const group = results.filter(result => result.arm === arm);
  assert.equal(group.length, protocol.replicates);
  medians[arm] = median(group.map(result => result.total));
}
let selected = 'C';
for (const arm of ['B', 'A']) {
  if (medians[arm] >= medians[selected] + 2) selected = arm;
}

const opened = new Set(results.flatMap(result => result.exposure.successfulReads));
console.log(JSON.stringify({
  medians, selected, seededControl: readJson('control.json').checks, results,
  neverOpened: corpus.filter(file => !opened.has(file)),
}, null, 2));
