// Cuts an app release:  npm run release -- patch | minor | major | current
//   patch = fixes, minor = new features, major = big changes, current = tag the present version as it is.
// Checks the code, bumps the version, writes CHANGELOG.md, commits and tags mobile-vX.Y.Z. It never pushes.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

import versionCode from './version-code.js';

process.chdir(new URL('..', import.meta.url).pathname);
const run = (cmd, args) => execFileSync(cmd, args, { stdio: 'inherit' });
const out = (cmd, args) => execFileSync(cmd, args, { encoding: 'utf8' }).trim();
const fail = (message) => {
  console.error(`✖ ${message}`);
  process.exit(1);
};
const version = () => JSON.parse(readFileSync('package.json', 'utf8')).version;

const kind = process.argv[2];
if (!['patch', 'minor', 'major', 'current'].includes(kind)) fail('Use: npm run release -- patch | minor | major | current');
if (out('git', ['status', '--porcelain'])) fail('Commit your changes first: a release must match what is in Git.');
if (out('git', ['branch', '--show-current']) !== 'main') fail('Releases are made from the main branch.');

run('npm', ['run', 'typecheck']);
run('npm', ['run', 'lint']);
run('npm', ['test']);

const previous = out('git', ['tag', '--list', 'mobile-v*', '--sort=-v:refname']).split('\n')[0];
if (kind !== 'current') run('npm', ['version', kind, '--no-git-tag-version']);
const next = version();
const tag = `mobile-v${next}`;
if (out('git', ['tag', '--list', tag])) fail(`${tag} already exists. Choose patch, minor or major.`);

const changes = out('git', ['log', '--no-merges', '--format=- %s', previous ? `${previous}..HEAD` : 'HEAD', '--', '.']);
const entry = `## ${next} (build ${versionCode(next)}) — ${new Date().toLocaleDateString('en-CA')}\n\n${changes || '- No app changes'}\n`;
const title = '# Changelog\n';
const older = existsSync('CHANGELOG.md') ? readFileSync('CHANGELOG.md', 'utf8').replace(title, '').trim() : '';
writeFileSync('CHANGELOG.md', `${title}\n${entry}${older ? `\n${older}\n` : ''}`);

run('git', ['add', 'CHANGELOG.md', 'package.json', 'package-lock.json']);
run('git', ['commit', '-m', `Release mobile ${next}`]);
run('git', ['tag', '-a', tag, '-m', `PlayArena mobile ${next}`]);
console.log(`\n✔ Released ${next} (build ${versionCode(next)}), tagged ${tag}. To publish: git push --follow-tags origin main`);
