# Repository instructions

This repository is Yaroslav's bilingual personal portfolio and engineering blog. See [SITE.md](SITE.md) for the Astro content structure and local commands.

## Article format

Apply these rules to new articles and substantial edits under `src/content/articles/`.

- Write a technical story for an engineer, in the author's own voice. Open with a small runnable example, an unexpected observation, a graph, or a specific problem. Show the behavior before explaining the internals. Give the reader a reason to keep reading.
- Develop the explanation in the order the reader needs it: reproduce the behavior, introduce the minimum background, trace the relevant implementation, show the cause, explain the change, then present the evidence and limits. Adapt this order to the subject rather than forcing every article into a template.
- Use ordinary, short paragraphs with a varied rhythm. Use first person for the author's real work. Explain unfamiliar terminology in context; never invent anecdotes, experiments, motivations, or opinions. Avoid a thesis-like introduction, generic motivation, exhaustive component catalogues, repeated conclusions, and promotional language.
- Use descriptive sentence-case section headings. Let one section lead to the next through a concrete question or finding. Do not add a manual table of contents by default. Keep the title and publication date at the top; descriptions and covers are for listings and metadata, not repeated hero content.
- Put small, syntax-highlighted fenced code snippets, terminal output, tables, and diagrams next to the paragraph where they matter. Introduce what to look for first and explain the result afterward. Label a code block with its real file name or a short descriptive label when useful (use `<p class="code-label">...</p>` followed by a blank line and the fence). Do not invent file names or claim unrun examples were executed.
- Use `<figure>` with a descriptive `alt` and concise `<figcaption>`; keep screenshots and plots legible and preserve their sources. Link relevant source code, issues and measurements in context. Keep supplementary recordings, slides and reproduction links near the end.
- End on the finding or a short recap when useful, followed by any limitations that affect its interpretation. Distinguish measured results from estimates; retain units, sample sizes, versions, methodology and scope.
- Keep article pages narrow, readable, responsive and visually quiet, using the existing site palette. Prefer inline evidence to oversized banners, cards or decorative labels.
- When a translation exists, update both languages together. Preserve matching filenames, frontmatter, section anchors, source citations, code, asset paths, factual qualifications and technical meaning. Write idiomatic Russian and English, not a literal translation.

## Mandatory Humanizer pass

For **every** new or edited article, use the `humanizer` skill before considering the text finished.

1. Locate and read the complete installed Humanizer skill. If it is not installed, retrieve its current instructions from [blader/humanizer](https://github.com/blader/humanizer/blob/main/SKILL.md) and apply them directly. Do not silently substitute generic proofreading. If neither source is available, report that the mandatory pass is blocked.
2. Review the entire draft in each language, including newly written sections, captions and headings. Apply the skill's editorial principles in the target language, preserving the author's voice and technical precision.
3. Remove artificial openings, formulaic contrasts, inflated claims, filler transitions, decorative emphasis, excessive dashes and repeated explanations when they add nothing. Keep genuine technical distinctions, qualifications and intentional voice.
4. Compare the edited text against its source: preserve claims, quotations, links, numbers, code, identifiers, dates and limitations. Do not use the Humanizer pass to invent facts or to change the author's conclusion.
5. In the PR description, explicitly record that Humanizer was used, which language versions were reviewed, and whether any portion could not be reviewed.

## Verification

Run `npm run check` and `npm run build` for article or template changes. Inspect both language routes, responsive layout, code block overflow, image and media links, and anchors. Report any checks you could not run; do not claim a check passed if it did not.
