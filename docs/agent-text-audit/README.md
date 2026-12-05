# Bubbles repository instruction audit

The [inventory](inventory.tsv) records the original 55 files and the checks or decisions that replaced their guidance. The original Markdown paths shrank from 212,636 to 41,879 bytes. The root instruction file shrank from 4,289 to 10 bytes.

| Repo instructions | Trial scores out of 10 | Median | Median first-request tokens |
| --- | --- | ---: | ---: |
| A. Full | 0, 8, 10 | 8 | 1,898 |
| B. Domain only | 7, 8, 9 | 8 | 883 |
| C. Minimal root | 7, 8, 8 | 8 | 816 |

The preregistered rule required a two-point median improvement to retain more guidance. All three arms tied on the Hebrew Memory Garden task, so the minimal root stays. No trial opened the PixiJS skill. One full-arm search surfaced six Markdown files, including the historical bug report. The exposure audit found no host or peer reads and no exposure to the withheld regression test. The seeded build failed the two target checks and passed the other six. The known-good build passed all eight.

Commit [94a8173](https://github.com/Alon-Krasne/bubbles/commit/94a8173a1b3ff9bc2bc00d92343e4b8e94b031e8) preserves the [full method, scores, and blinded artifacts](https://github.com/Alon-Krasne/bubbles/tree/94a8173a1b3ff9bc2bc00d92343e4b8e94b031e8/docs/agent-text-audit) and the [macOS replay runner and preregistration](https://github.com/Alon-Krasne/bubbles/tree/94a8173a1b3ff9bc2bc00d92343e4b8e94b031e8/scripts/agent-text-audit). The regular CI suite runs the [bilingual browser checks](../../scripts/test-memory-hebrew-board.mjs).
