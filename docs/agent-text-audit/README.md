# Bubbles repository instruction audit

The baseline was the tracked main tree at dde547c. The [inventory](inventory.tsv) records claim groups, baseline sizes, and dispositions for 33 Markdown files, 14 rendered production documents, and eight input manifests. The original Markdown corpus fell from 212,636 to 40,336 bytes, an 81% reduction. This count measures the original file paths and excludes this audit record. The root instruction file fell from 4,289 to 10 bytes.

## Scorecard

| Repo instructions | Replicate totals out of 10 | Median | Median first-request input tokens |
| --- | --- | ---: | ---: |
| A. Full | 7, 8, 10 | 8 | 1,896 |
| B. Domain only | 6, 6, 7 | 6 | 881 |
| C. Minimal root | 9, 7, 6 | 7 | 816 |

The [preregistered rule](../../scripts/agent-text-audit/protocol.json) required a two-point median improvement to promote more text. A scored one point above C with 1,080 more first-request input tokens. B scored one point below C with 65 more tokens. C was selected. The results cover one Memory Garden maintenance task and three replicates. Renderer work, art production, and save schema changes were outside the sample.

## What was exercised

Every trial received the same task and a clean, single-commit copy of main with the same previously fixed Hebrew Memory regression reintroduced. A contained the original root, Markdown files, and PixiJS skill. B and C had only their assigned Markdown root. Shared game code, test files, assets, and rendered media records were identical. The runner verified that the commit trees matched outside the Markdown corpus.

Gemini 3 Flash produced nine patches in isolated Pi sessions. Chromium scored eight behavioral checks using a fresh build and temporary local D1 for each patch. The seeded control passed six checks and failed both targeted checks. The known-good build passed all eight. The GPT-5.4 mini judge scored patch locality and maintainability together from anonymized diffs and browser observations. The first grading response omitted an entry. The judge rescored all nine with numbered labels and the same rubric. [Individual scores, failures, and exposure](results.json)

## What reached the agents

All nine prompts contained the assigned root. A also contained the PixiJS skill path. Tool results showed zero opens of Markdown documents or the PixiJS skill in the scored sessions. Searches in four B or C sessions surfaced a line from the common archived visual storyboard about Memory Garden's role in the original finale. No transcript showed a read of another condition or a host skill. The [results](results.json) list the files whose content never surfaced.

An initial Codex batch was excluded because its prompt injected account-level policy and skill metadata and agents read host skills. Pi made the actual root and skill index observable. OpenRouter rejected candidate calls on credit reservation, so the second provider attempt was also excluded and the same Gemini model ran directly through Google for all nine scored sessions. One trial restarted from a clean copy when a recursive search picked up its own temporary shell log. These exclusions occurred before grading.

## What runs in CI

GitHub Actions now runs the TypeScript compiler, the version and lockfile checks, catalog regeneration checks, Hebrew RTL and recorded-speech checks, storybook consistency checks, and the existing build, save, vocabulary, and route suites. A built-browser check covers the recurring trial failures around picture-only matches, Hebrew target names, and match feedback. It also exercises exact Hebrew recording playback, English hints, the completion hold, and resetting a finished round.

The new project gates rejected deliberate mutations to the generated catalog, RTL declaration, browser speech call, and unchanged PR version. The replay toolkit is in [scripts/agent-text-audit](../../scripts/agent-text-audit).
