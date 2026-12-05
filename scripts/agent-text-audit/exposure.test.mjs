import assert from 'node:assert/strict';
import { test } from 'node:test';
import { auditTools, median, verifyPrompt, withheldPaths } from './exposure.mjs';

function toolRead(path, text, isError = false) {
  return [
    { type: 'tool_execution_start', toolCallId: 'read-1', toolName: 'read', args: { path } },
    { type: 'tool_execution_end', toolCallId: 'read-1', isError, result: { content: [{ type: 'text', text }] } },
  ];
}

test('validates all prompt text before accepting a trial', () => {
  const metadata = '\nCurrent date: 2026-12-05\nCurrent working directory: /tmp/board';
  assert.doesNotThrow(() => verifyPrompt('# Bubbles\n' + metadata, '# Bubbles', '/tmp/board'));
  assert.throws(() => verifyPrompt('# Bubbles\nExtra instructions' + metadata, '# Bubbles', '/tmp/board'),
    /Unexpected instructions/);
  assert.throws(() => verifyPrompt('# Bubbles' + metadata, '# Bubbles', '/tmp/other-board'));
});

test('keeps denied reads distinct from leaked content', () => {
  const heldOut = withheldPaths[0];
  const audit = auditTools(toolRead(heldOut, 'No such file', true), [], []);
  assert.deepEqual(audit.attemptedReads, [heldOut]);
  assert.deepEqual(audit.successfulReads, []);
  assert.throws(() => auditTools(toolRead(heldOut, 'Historical test source'), [], []), /received the historical probe/);
  assert.throws(() => auditTools(toolRead('unexpected.log', 'englishHaveNoWord'), [], []), /Withheld historical probe content/);
  assert.throws(() => auditTools(toolRead('/tmp/other-board/AGENTS.md', 'Other condition'), [], ['/tmp/other-board']),
    /outside its assigned checkout/);
});

test('calculates the median for odd and even sample sizes', () => {
  assert.equal(median([10, 7, 8]), 8);
  assert.equal(median([8, 2, 6, 4]), 5);
});
