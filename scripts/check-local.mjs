import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const tests = [
  'scripts/redirects.test.js',
  'scripts/roster-links.test.js',
  // Derived, not listed: the hand-kept list ran a subset of the simulation
  // regressions and never touched the promoted _v2 editions, the arcade or
  // aif_core.
  ...readdirSync(join(root, 'simulations/tests'))
    .filter((name) => name.endsWith('.test.js'))
    .sort()
    .map((name) => `simulations/tests/${name}`),
];

for (const file of tests) {
  if (!(await Bun.file(join(root, file)).exists())) {
    throw new Error(`Missing local regression ${file}`);
  }
}

const run = (args) =>
  Bun.spawnSync([process.execPath, ...args], {
    cwd: root,
    stdio: ['ignore', 'inherit', 'inherit'],
  });

for (const args of [['scripts/check-site.mjs'], ['scripts/build-sitemap.mjs', '--check']]) {
  const result = run(args);
  if (!result.success) process.exit(result.exitCode || 1);
}

// One process per file: several regressions are standalone scripts that call
// process.exit themselves, and a shared `bun test` invocation lets the first
// exit hide the rest. A file that cannot resolve a host package is reported as
// a skip with the package named, never as a pass.
const failed = [];
const skipped = [];
for (const file of tests) {
  const result = Bun.spawnSync([process.execPath, 'test', file], {
    cwd: root,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const output =
    new TextDecoder().decode(result.stdout) + new TextDecoder().decode(result.stderr);
  process.stdout.write(output);
  if (!result.success) {
    const missing = output.match(/Cannot find package '([^']+)'/);
    // A file that cannot load a host package is only a skip if its own model
    // checks did not fail before it got there: an uncaught missing-package error
    // must not launder a failing regression as SKIP.
    const failingCheck = /^FAIL\b/m.test(output);
    if (missing && !failingCheck) skipped.push(`${file} (needs ${missing[1]})`);
    else failed.push(file);
  }
}

console.log(
  `\n${tests.length} regression files: ${failed.length} failed, ${skipped.length} skipped`,
);
for (const entry of skipped) console.log(`SKIP: ${entry}`);
if (skipped.length) console.log('Install the named package to run these checks.');
if (failed.length) {
  for (const file of failed) console.error(`FAILED: ${file}`);
  process.exit(1);
}
