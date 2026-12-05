# Bubbles repository instruction audit

The baseline was the tracked main tree at dde547c. The [inventory](inventory.tsv) records claim groups, baseline sizes, and dispositions for 33 Markdown files, 14 rendered production documents, and eight input manifests. The original Markdown paths fell from 212,636 to 41,879 bytes, an 80% reduction. This count excludes the new audit record. The root instruction file fell from 4,289 to 10 bytes.

## Corrected scorecard

| Repo instructions | Replicate totals out of 10 | Median | Median first-request input tokens |
| --- | --- | ---: | ---: |
| A. Full | 0, 8, 10 | 8 | 1,898 |
| B. Domain only | 7, 8, 9 | 8 | 883 |
| C. Minimal root | 7, 8, 8 | 8 | 816 |

All three medians tied. The [preregistered rule](../../scripts/agent-text-audit/protocol.json) required a two-point median improvement to retain a larger set, so the minimal root stays. The full set used 1,082 more first-request tokens than the minimal root. It produced the only 10-point patch and the only patch that failed to launch, which displayed an undefined-variable error in both languages. These results describe one Memory Garden maintenance task. Renderer work, art production, and save schema changes were outside the sample.

## Method and evidence

Each Gemini 3 Flash session received the same regression on a clean, single-commit copy of main. The full arm contained the original project root, skill, and Markdown files. The other two contained only their assigned Markdown root. The runner verified that the trees matched outside the text corpus and withheld both original regression test scripts and their npm command from every arm. Preflight verified that Node could load the project's dependencies in each sandbox, while reads of the live checkout and peer conditions failed.

Chromium exercised eight checks on fresh builds using temporary local D1. The seeded control failed the two targeted checks and passed the other six. The known-good build passed all eight. An initial grading pass depended on internal card kinds. The corrected probe orients pairs using the target text and speaker control. It records each scenario independently and confirms that all pairs were matched before grading the completion hold and reset. All nine patches were regraded with these same criteria.

The separate GPT-5.4 mini judge received anonymous diffs and browser observations with their probe verdicts. Its system prompt was recorded and validated, and it had no tools. The [blinded artifacts](artifacts.json) and [individual scores and exposure records](results.json) contain the evidence behind each point.

## What reached the agents

All nine prompts contained the assigned root. The full arm also received the PixiJS skill path, and no session opened the skill. One full-arm session surfaced six Markdown files through search, including the old Memory bug report in the repository's progress journal. Searches in four sessions surfaced a line from the shared archived visual storyboard. The exposure audit found no successful reads from host or peer conditions and no exposure to the withheld test. The results list the 48 files whose content never surfaced.

The initial study recorded medians of 8, 6, and 7. It left the historical test in the trial checkouts, and a sandbox metadata rule blocked three attempts to run it. The corrected study above supersedes those scores.

## Checks and replay

GitHub Actions runs the TypeScript compiler, version and lockfile checks, vocabulary generation checks, Hebrew RTL and recorded-speech checks, storybook consistency, and the build, save, vocabulary, and route suites. The standalone browser command rebuilds the app before exercising both learning paths. The storybook check rejects missing links in the rendered artifact.

The replay runner targets macOS with its native sandbox. It uses Pi with the providers in the protocol, installed Node dependencies, and Chromium through agent-browser. Run the replay with the command below. It prints the records directory for the scoring command.

```sh
npm ci
node scripts/agent-text-audit/run.mjs
node scripts/agent-text-audit/summarize.mjs <records-directory>
```
