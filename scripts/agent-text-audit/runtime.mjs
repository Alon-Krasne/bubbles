import { execFileSync, spawn } from 'node:child_process';
import { createWriteStream, realpathSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

export const project = realpathSync(resolve(import.meta.dirname, '../..'));
export const hostRoots = [project, dirname(execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd: project, encoding: 'utf8' }).trim()),
  ...['.agents', '.claude', '.cursor', '.codex/skills', '.pi/agent/skills', '.t3'].map(path => join(homedir(), path))];

export const flags = ['--offline', '--no-context-files', '--no-skills', '--no-extensions',
  '--no-prompt-templates', '--no-themes', '--no-session', '--thinking', 'low', '--mode', 'json', '-p'];
export const pi = execFileSync('which', ['pi'], { encoding: 'utf8' }).trim();

export const sandbox = (campaign, capture, path, prompt) => [
    '(version 1)', '(allow default)',
    '(deny file-read* (subpath ' + JSON.stringify(campaign) + '))',
    '(allow file-read-metadata (literal ' + JSON.stringify(campaign) + ') (literal ' + JSON.stringify(dirname(path)) + '))',
    '(allow file-read* (subpath ' + JSON.stringify(path) + '))',
    ...hostRoots.map(dir => '(deny file-read* (subpath ' + JSON.stringify(dir) + '))'),
    '(allow file-read* (literal ' + JSON.stringify(capture) + '))',
    '(deny file-write* (subpath ' + JSON.stringify(campaign) + '))',
    '(allow file-write* (subpath ' + JSON.stringify(path) + ') (literal ' + JSON.stringify(prompt) + '))',
].join('\n');


export function run(command, args, { cwd, log, timeout, env = {} }) {
  return new Promise((done, fail) => {
    const child = spawn(command, args, {
      cwd, detached: true, stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, ...env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_SYSTEM: '/dev/null' },
    });
    const out = createWriteStream(log);
    child.stdout.pipe(out, { end: false });
    child.stderr.pipe(createWriteStream(log + '.stderr'));
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      try {
        process.kill(-child.pid, 'SIGKILL');
      } catch (error) {
        if (error.code !== 'ESRCH') throw error;
      }
    }, timeout);
    child.once('error', error => {
      clearTimeout(timer);
      fail(error);
    });
    child.once('close', code => {
      clearTimeout(timer);
      out.end(() => done(timedOut ? null : code));
    });
  });
}
