import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const tests = [
  'scripts/redirects.test.js',
  'scripts/roster-links.test.js',
  'simulations/tests/ant_colony.test.js',
  'simulations/tests/apple_frog.test.js',
  'simulations/tests/cochlea.test.js',
  'simulations/tests/dopamine_daniel.test.js',
  'simulations/tests/fep_surprise.test.js',
  'simulations/tests/human_ai_fep.test.js',
  'simulations/tests/human_eye.test.js',
  'simulations/tests/ink_presentation.test.js',
  'simulations/tests/school6.test.js',
  'simulations/tests/t_maze_crr.test.js',
  'simulations/tests/t_maze_fep.test.js',
  'simulations/tests/tree_quiz.test.js',
];

for (const file of tests) {
  if (!(await Bun.file(join(root, file)).exists())) {
    throw new Error(`Missing local regression ${file}`);
  }
}

for (const args of [['scripts/check-site.mjs'], ['scripts/build-sitemap.mjs', '--check'], ['test', ...tests]]) {
  const result = Bun.spawnSync([process.execPath, ...args], {
    cwd: root,
    stdio: ['ignore', 'inherit', 'inherit'],
  });
  if (!result.success) process.exit(result.exitCode || 1);
}
