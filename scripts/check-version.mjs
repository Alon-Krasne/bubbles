import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const readJson = name => JSON.parse(readFileSync(new URL(name, root), 'utf8'));
const version = readJson('package.json').version;
const lock = readJson('package-lock.json');
const parseVersion = value => {
  assert.match(value, /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/, 'Expected a MAJOR.MINOR.PATCH version');
  return value.split('.').map(BigInt);
};

const current = parseVersion(version);
assert.equal(lock.version, version, 'Run npm version <major|minor|patch> --no-git-tag-version to update the lockfile');
assert.equal(lock.packages[''].version, version, 'Root package-lock version must match package.json');

const base = process.argv[2];
if (base) {
  assert.match(base, /^[a-f0-9]{40}$/, 'Pass the base commit SHA');
  const previousFile = execFileSync('git', ['show', `${base}:package.json`], { cwd: root, encoding: 'utf8' });
  const previous = parseVersion(JSON.parse(previousFile).version);
  const change = current.findIndex((part, index) => part !== previous[index]);
  assert.ok(change >= 0 && current[change] > previous[change],
    'Bump the package version above the pull request base');
}
