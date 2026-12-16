import { expect, test } from 'bun:test';

// The .org pages explain each role. The Institute's structure pages list names.
for (const [page, slug] of [
  ['sab', 'scientific-advisory-board'],
  ['bod', 'board-of-directors'],
]) {
  test(`${page}: separate the dated roster from the application form`, async () => {
    const html = await Bun.file(new URL(`../pages/${page}.html`, import.meta.url)).text();
    const canonical = [];
    const roster = [];
    const applications = [];
    const collect = (links) => ({
      element(element) { links.push(element.getAttribute('href')); },
    });
    await new HTMLRewriter()
      .on('head link[rel="canonical"]', collect(canonical))
      .on('main aside a.aii-btn', collect(roster))
      .on('main aside a:not(.aii-btn)', collect(applications))
      .transform(new Response(html)).text();

    expect(canonical).toEqual([`https://activeinference.org/pages/${page}.html`]);
    expect(roster).toEqual([`https://activeinference.institute/structure/${slug}/`]);
    expect(applications).toContain(`https://${page}form.activeinference.institute/`);
  });
}
