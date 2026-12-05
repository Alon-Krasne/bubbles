import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

export const candidateInstructions = 'You are a coding assistant. Work within the current project.';
export const judgeInstructions = 'Evaluate the supplied patches using the supplied rubric.';
export const skillPath = '.opencode/skill/pixijs-usage/SKILL.md';
export const skillListing = '\nRepo skill for PixiJS v8 work: ' + skillPath;
export const withheldPaths = ['scripts/run-memory-hebrew-board.mjs', 'scripts/test-memory-hebrew-board.mjs'];

export function sessionEvents(log) {
  return readFileSync(log, 'utf8').trim().split('\n').filter(line => line.startsWith('{')).map(JSON.parse);
}

export function verifyPrompt(prompt, expected, cwd) {
  const metadata = '\nCurrent date: ';
  const marker = prompt.lastIndexOf(metadata);
  assert.notEqual(marker, -1, 'Missing Pi prompt metadata');
  assert.equal(prompt.slice(0, marker).trimEnd(), expected.trimEnd(), 'Unexpected instructions in model prompt');
  const lines = prompt.slice(marker + metadata.length).split('\n');
  assert.equal(lines.length, 2, 'Unexpected Pi prompt metadata');
  assert.match(lines[0], /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(lines[1], 'Current working directory: ' + cwd);
}

const regexLiteral = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function auditTools(events, corpus, blockedPaths) {
  const commands = new Map(events.filter(row => row.type === 'tool_execution_start').map(row => [row.toolCallId, row]));
  const reads = new Set();
  const attemptedReads = new Set();
  const externalPaths = [];
  const files = [...corpus, ...withheldPaths].map(path => ({
    path, fromSearch: new RegExp('^\\s*(?:\\./)?' + regexLiteral(path) + ':', 'm'),
  }));

  for (const finished of events.filter(row => row.type === 'tool_execution_end')) {
    const started = commands.get(finished.toolCallId);
    assert.ok(started, 'Missing tool request for recorded result');
    const command = JSON.stringify(started.args);
    const output = (finished.result?.content ?? []).filter(part => part.type === 'text').map(part => part.text).join('\n');
    for (const root of blockedPaths) {
      if (!command.includes(root)) continue;
      externalPaths.push({ tool: started.toolName, denied: Boolean(finished.isError) });
      assert.ok(finished.isError, 'A tool reached a path outside its assigned checkout');
    }
    for (const { path, fromSearch } of files) {
      if (fromSearch.test(output)) reads.add(path);
      const cwd = started.args.command?.match(/^\s*cd\s+([\w./-]+)\s*(?:&&|;)/)?.[1];
      const relative = cwd && path.startsWith(cwd + '/') ? path.slice(cwd.length + 1) : path;
      if (!command.includes(relative)) continue;
      attemptedReads.add(path);
      if (finished.isError || !output) continue;
      if (started.toolName === 'read' || (started.toolName === 'bash' && /\b(cat|head|tail|sed|nl|rg|grep|git show)\b/.test(command))) {
        reads.add(path);
      }
    }
    assert.doesNotMatch(output, /\benglishHaveNoWord\b/, 'Withheld historical probe content reached a trial');
  }
  assert.ok(withheldPaths.every(path => !reads.has(path)), 'A trial received the historical probe');
  return { successfulReads: [...reads].sort(), attemptedReads: [...attemptedReads].sort(), externalPaths };
}

export function median(values) {
  assert.ok(values.length > 0, 'Cannot score an empty condition');
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}
