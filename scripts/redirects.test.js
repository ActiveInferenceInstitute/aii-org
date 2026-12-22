import { expect, test } from 'bun:test';

// Retired addresses that archived newsletters and other repositories still link to.
const institute = 'https://activeinference.institute/';
const redirects = {
  'home': institute,
  'education/internship': `${institute}programs/internship/`,
  'education/volunteer': `${institute}volunteer/`,
  'education/Physics-Fields-2023': `${institute}projects/physics-course/`,
  'about/scientific-advisory-board': `${institute}structure/scientific-advisory-board/`,
  'about/board-of-directors': `${institute}structure/board-of-directors/`,
  'research': `${institute}learning/`,
  'research/resources': `${institute}resources/`,
  'research/active-blockference': `${institute}projects/active-blockference/`,
  'research/journal': 'https://activeinferenceinstitute.github.io/ActiveInferenceJournal/',
};

const sitemap = await Bun.file(new URL('../sitemap.xml', import.meta.url)).text();

for (const [path, target] of Object.entries(redirects)) {
  test(`/${path} forwards to its current page`, async () => {
    const html = await Bun.file(new URL(`../${path}/index.html`, import.meta.url)).text();
    const found = { refresh: [], canonical: [], robots: [], links: [] };
    const collect = (list, attribute) => ({
      element(element) { list.push(element.getAttribute(attribute)); },
    });
    await new HTMLRewriter()
      .on('head meta[http-equiv="refresh"]', collect(found.refresh, 'content'))
      .on('head link[rel="canonical"]', collect(found.canonical, 'href'))
      .on('head meta[name="robots"]', collect(found.robots, 'content'))
      .on('main a', collect(found.links, 'href'))
      .transform(new Response(html)).text();

    expect(found).toEqual({
      refresh: [`0; url=${target}`],
      canonical: [target],
      robots: ['noindex,follow'],
      links: [target],
    });
    expect(sitemap).not.toContain(`<loc>https://activeinference.org/${path}`);
  });
}
