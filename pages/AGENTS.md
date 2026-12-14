# AGENTS.md — Site Pages Directory

## Architecture

These are standard layout pages that depend heavily on root components. They are NOT standalone.

Every page in this directory MUST include the following in its `<head>`:
```html
<link rel="stylesheet" href="../site.css">
```

And MUST include at the end of `<body>`:
```html
<script src="../site-components.js"></script>
```

The injection mount points `<div id="site-header"></div>` and `<div id="site-footer"></div>` must be present.

Images and assets are referenced relative to the parent directory: `../assets/`

## Keyboard access and catalogue changes

Keep the content inside `<main id="main-content" tabindex="-1">` so the
shared skip link can move focus to it. Test a direct page load and follow a
relative link back to the home page under the [project mount](../docs/guides/local-development.md).

For [the catalogue](simulations.html), check the primary destination and
any original edition separately. Keep level, format and chapter filters in
sync with the entry. Verify the unfiltered list with scripting disabled.
Run `bun scripts/check-local.mjs` from the repository root. The
[sitemap generator](../scripts/build-sitemap.mjs) distinguishes original
links by the `sm-orig-link` class.
