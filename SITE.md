# Personal site

The Astro site lives alongside the GitHub profile `README.md`. Its dark, narrow, minimal layout follows the visual style of the supplied ITMO page and uses Inter.

## Local development

```sh
npm install
npm run dev
```

Use `npm run build` for a static build and `npm run check` for Astro and TypeScript diagnostics.

## Updating projects

Edit the `projects` array in `src/data/profile.ts` to update the selected work section on both homepages. Provide English and Russian descriptions, the repository URL, optional documentation URLs, and technology tags.

## Publishing articles

Follow the [article format and mandatory Humanizer workflow](AGENTS.md) before publishing.

Add Markdown files to `src/content/articles/en/` or `src/content/articles/ru/`. Matching file names link translations. Each article needs frontmatter like this:

```yaml
---
title: 'Article title'
description: 'A short summary.'
published: 2026-09-28
language: en
tags: ['Engineering']
draft: false
---
```

Set `draft: true` to hide an unfinished article. A translation is optional.

## GitHub Pages

The workflow in `.github/workflows/deploy.yml` builds and publishes the site on every push to `main`. In the repository's **Settings → Pages**, set **Build and deployment → Source** to **GitHub Actions**. The site will be available at `https://yaroslavlky.github.io/yaroslavlky/`.

The `site` and `base` values in `astro.config.mjs` target that URL. Update both if the repository or host changes.
