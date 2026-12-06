// Builds sitemap.xml from the site itself, so it cannot drift from the pages.
//
//   bun scripts/build-sitemap.mjs          rewrite sitemap.xml
//   bun scripts/build-sitemap.mjs --check  fail if the listed URLs are out of date
//
// Listed: the home page, every page in pages/, and every simulation the
// catalogue (pages/simulations.html) presents as a main entry. Original
// editions shown under "Open the original" are left out, so each topic has one
// listed address. <lastmod> is the date of the file's last commit, or today for
// a file with uncommitted changes. --check compares addresses only, not dates.
import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const origin = 'https://activeinference.org/';
const check = process.argv.includes('--check');

const git = (...args) => {
  const run = Bun.spawnSync(['git', ...args], { cwd: root });
  return run.success ? run.stdout.toString().trim() : '';
};

const pages = (await readdir(join(root, 'pages'))).filter((name) => name.endsWith('.html')).sort();
const catalogue = await Bun.file(join(root, 'pages/simulations.html')).text();
const simulations = new Set();
for (const [tag, href] of catalogue.matchAll(/<a\b[^>]*\bhref="\.\.\/(simulations\/[^"#?]+\.html)"[^>]*>/g)) {
  if (!/class="[^"]*\bsm-orig-link\b/.test(tag)) simulations.add(href);
}

const files = ['index.html', ...pages.map((name) => `pages/${name}`), ...[...simulations].sort()];
for (const file of files) {
  if (!(await Bun.file(join(root, file)).exists())) throw new Error(`Sitemap source missing: ${file}`);
}
const address = (file) => origin + (file === 'index.html' ? '' : file.split('/').map(encodeURIComponent).join('/'));

if (check) {
  const listed = [...(await Bun.file(join(root, 'sitemap.xml')).text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  const wanted = files.map(address);
  const missing = wanted.filter((url) => !listed.includes(url));
  const extra = listed.filter((url) => !wanted.includes(url));
  if (missing.length || extra.length) {
    for (const url of missing) console.error(`sitemap.xml is missing ${url}`);
    for (const url of extra) console.error(`sitemap.xml lists ${url}, which the site no longer presents`);
    console.error('FAIL: run `bun scripts/build-sitemap.mjs` and commit sitemap.xml.');
    process.exit(1);
  }
  console.log(`PASS: sitemap.xml lists all ${wanted.length} public addresses.`);
} else {
  const today = new Date().toISOString().slice(0, 10);
  const rows = files.map((file) => {
    const dirty = git('status', '--porcelain', '--', file) !== '';
    const date = (!dirty && git('log', '-1', '--format=%cs', '--', file)) || today;
    return `  <url><loc>${address(file)}</loc><lastmod>${date}</lastmod></url>`;
  });
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${rows.join('\n')}\n</urlset>\n`;
  await Bun.write(join(root, 'sitemap.xml'), xml);
  console.log(`Wrote sitemap.xml with ${files.length} addresses.`);
}
