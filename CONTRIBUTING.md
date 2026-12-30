# Contributing

Start with the [offline shot planner](examples/README.md) or the [dashboard setup](README.md#getting-started). If you find a problem, [check existing issues](https://github.com/bilalsatti12/youtube-automation-agent/issues) and include a minimal example. Use [private reporting](SECURITY.md) for security concerns.

## First contributions

[Find an open starter task](https://github.com/bilalsatti12/youtube-automation-agent/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22). Comment with a short proposed approach before starting to avoid duplicate work. A useful change fixes a specific user problem and includes a way to verify it.

### Choose a task

These links show unassigned volunteer tasks. Check the latest comments before starting. If someone is already working on a fix, [find an issue with no comments](https://github.com/bilalsatti12/youtube-automation-agent/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22+no%3Aassignee+comments%3A0).

| I want to | Open tasks | What to include in the PR |
| --- | --- | --- |
| Reproduce a problem | [Bug fixes](https://github.com/bilalsatti12/youtube-automation-agent/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22+no%3Aassignee+label%3Abug) | A small failing example and a passing regression test |
| Build a small tool | [Features](https://github.com/bilalsatti12/youtube-automation-agent/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22+no%3Aassignee+label%3Aenhancement) | An example of the new behavior and a check that the existing workflow still works |
| Help someone get started | [Documentation](https://github.com/bilalsatti12/youtube-automation-agent/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22+no%3Aassignee+label%3Adocumentation) | The exact commands you tried and what you saw |

For example, a useful first comment might be “I reproduced this with a two-line script on Node 24. I’ll add a regression test for both SRT and WebVTT before changing the sentence splitter.”

### Try a change without installing dependencies

From the root of your fork, use Node.js 24 and npm. These checks use local examples and need no credentials, browser or channel.

```sh
npm run test:offline
node scripts/import-storyboard.js examples/storyboard.json --text
node scripts/import-storyboard.js examples/storyboard.json --tsv
node scripts/subtitle-drafts.js examples/train.txt --vtt
```

| If you want to work on | Start here | Add a regression case here |
| --- | --- | --- |
| Caption text and timing | [Subtitle exporter](scripts/subtitle-drafts.js) | [Subtitle tests](scripts/tests/subtitle-drafts.js) |
| Import validation | [Shared parser](dashboard/storyboard-import.js) | [Import tests](scripts/tests/storyboard-import.js) |
| Command-line behavior | [Importer](scripts/import-storyboard.js) | [Offline CLI tests](scripts/tests/offline.test.js) |
| Keyboard and preview behavior | [Dashboard importer](dashboard/storyboard-import.js) | [Browser tests](scripts/tests/storyboard-browser.js) |

Reproduce the problem before editing. Include the smallest example and the result before and after your change in your PR. For the full checks, follow [Getting started](#getting-started) below.

If your language needs a different sentence boundary, include a short original input, the expected cues and a case where the same punctuation should stay inside a cue.

For a small offline change, run `node scripts/import-storyboard.js examples/storyboard.json`. Try a sentence with an abbreviation or a question in your own language. Compare the narration with `plan.shots`. If words disappear or the cut changes the meaning, include the smallest original example in a [planner test](scripts/tests/narration-shot-planner.js) and explain the expected cut. Avoid submitting private scripts or unrelated formatting changes.

Other ways to help

- Reproduce the [offline render](examples/README.md#render-a-local-mp4) on a different operating system and report the exact duration and FFmpeg version if they differ.
- Add a short, original multilingual narration fixture to [the planner tests](scripts/tests/narration-shot-planner.js). State which words and punctuation must survive the split.
- Test a thumbnail at small sizes using a synthetic image in [the quality checks](scripts/tests/quality-privacy.js). Include both a clear and a challenging example.

Use the [issue form](https://github.com/bilalsatti12/youtube-automation-agent/issues/new/choose) for unexpected results. These tasks require no channel access, model credits or uploads.

## Verification options

- Run `npm run test:dashboard` after installing Chromium. The command uses disposable data, a private browser context and a simulated clipboard. Both browser checks must pass.
- The **Manual verification** workflow runs only on request. Choose **windows-speech** to run the installed recognizer checks. A Windows runner missing the recognizer or voice cannot pass. The same checks run locally with `npm run test:speech`.
- Choose **openssf-criticality** to request a public GitHub signal report using OpenSSF criticality_score v2.0.4 with deps.dev disabled. The score is a point-in-time estimate. Missing output fails the job and must not be interpreted as a zero score. Check hosted runner availability and costs before running either job.

### Reading the activity report

The manual job shows two results. The first is the output of the unchanged OpenSSF v2.0.4 collector. Its [one-row requests](https://github.com/ossf/criticality_score/blob/v2.0.4/internal/collector/github/legacy/issues.go) can return zero when GitHub supplies a next cursor without a last page number ([upstream issue #840](https://github.com/ossf/criticality_score/issues/840)). The report checks the pagination links without logging headers or conversation text.

The second result uses GitHub CLI to follow every page over the same 90-day lookback. It counts distinct issues and PRs, their closed subset and conversation comments. Inline code review comments are excluded. The job passes both sets of inputs to [OpenSSF’s unmodified scorer](https://github.com/ossf/criticality_score/tree/v2.0.4/cmd/scorer) with its default weights. All seven other signals stay unchanged. The job fails if the scorer cannot reproduce the original score or disagrees with the independent calculation. The paginated result is local to this report. External services run their own checks.

Run `GITHUB_REPOSITORY=owner/repo node scripts/growth/criticality.js` with GitHub CLI authenticated for counts only. Append `score.txt --verify` to check a fresh v2.0.4 text report for the same repository using Go. The manual workflow does this automatically. Run `node --test scripts/tests/criticality.test.js` for offline tests.

## Ground rules

1. **One concern per PR.** Explain the user-visible change and link the issue where possible. If your change has independent parts, stack them as separate PRs.
2. **Don't regenerate `package-lock.json`** unless your PR is specifically about dependencies. Lockfile churn hides real changes and is a supply-chain review burden.
3. **Lint and tests must pass** — CI runs `npm run lint` and `npm test` on every PR. If you fix a bug, add a regression test in `test.js` (see the existing `SystemTest` methods for the pattern).
4. **Rebase on `master`** before opening or updating a PR.
5. **Describe how you tested it.** "Ran `npm start`, generated a video with Gemini-only credentials, verified a real .mp4 appeared in `data/videos/`" beats any amount of code description.

## Getting started

```bash
git clone <your-fork> youtube-automation-agent
cd youtube-automation-agent
npm ci
npx playwright install chromium
npm run lint
npm test
```

Replace `<your-fork>` with your fork URL. Run `npm start` for a local dashboard in Setup Mode. Report which checks you ran, the operating system and Node version, and whether you tested live providers or offline fixtures. Keep private keys, runtime data and personal screenshots out of pull requests.

## Reproduce integration checks

Run these commands from the repository root after installing dependencies. Use a clean checkout without channel credentials.

| Check | Command | Evidence |
| --- | --- | --- |
| OpenAI-compatible HTTP | `node -e "require('./scripts/tests/provider-http')()"` | The SDK talks to a loopback server. This checks retry parameters, not a live model or quota. |
| Research and visibility | `node -e "require('./scripts/tests/review-boundaries')()"` | Generated approvals remain pending. The upload mock checks private, unlisted and scheduled public requests. |
| Slideshow | `npm test` | Look for Slideshow Renderer. With Chromium and FFmpeg installed it checks three ordered PNGs and renders local video. A partial result means an assertion was skipped. |
| Installed speech | `npm run test:speech` | Requires Windows, the en-US System.Speech recognizer, Microsoft David Desktop, .NET Framework and FFmpeg. Uses disposable audio. Exit 0 requires both acoustic checks, 2 means unavailable and 1 indicates an error. |

The portable suite allows unavailable integrations. Include the partial and skipped groups in your report even when the process exits successfully. Never attach credentials, account billing details or private media.

## Project structure

```
youtube/
├── agents/          # one file per pipeline agent (strategy, script, thumbnail, SEO, production, publishing, analytics)
├── dashboard/       # web dashboard served by index.js
├── database/        # SQLite schema and access layer
├── schedules/       # cron-based automation
├── scripts/         # maintenance scripts (growth snapshot, README screenshots)
├── utils/           # AI text, media, and video providers; operator, readiness, engagement, and other services
├── config/          # credential files (examples are committed)
├── data/            # generated content and the local database
├── docs/            # feature guide, API reference, providers, troubleshooting, design notes
├── examples/        # verified real output from the community
├── index.js         # Express server and agent startup
├── walkthrough.js   # guided setup (npm run walkthrough)
├── setup.js         # classic setup (npm run setup)
└── test.js          # system test suite (npm test)
```

## Extending

### Add a text provider

Any provider with an OpenAI-compatible chat completions API can be added as a preset in `utils/ai-text-service.js`:

```javascript
deepseek: {
  name: 'DeepSeek',
  baseURL: 'https://api.deepseek.com',
  defaultModel: 'deepseek-flash',
  models: ['deepseek-flash', 'deepseek-v4-pro'],
  envKey: 'DEEPSEEK_API_KEY',
},
```

Then add a matching entry to `AI_PROVIDER_GUIDE` in `walkthrough.js` and a setup option in `utils/credential-manager.js`, add the provider to [`docs/providers.md`](docs/providers.md), and run `npm test`. The walkthrough test fails if any provider is missing a complete guide.

### Add a video provider

Video providers live in `utils/video-providers.js`. Each one extends `VideoProvider`, implements `isAvailable`, `createTask`, `getTask`, and `downloadResult`, and is registered in `VideoProviderRegistry`.

## README screenshots

The screenshots in the README are captured by `npm run docs:screenshots`, which starts the dashboard from your checkout and saves PNGs to `assets/screenshots/`. Re-run it after a visible dashboard change. Capture from a database with at least one real production: the project never presents mock or simulated output as real.

## Where help is most wanted

Check the [open issues](https://github.com/bilalsatti12/youtube-automation-agent/issues) and the [roadmap](docs/roadmap.md). Useful first changes include a reproducible narration edge case, an accessibility fix or a clearer installation step tested on your OS.

## Reporting bugs

Use the [bug report form](https://github.com/bilalsatti12/youtube-automation-agent/issues/new?template=bug_report.yml). Include a sanitized error and your setup steps.

## Maintainer development workflow

The creator authorizes routine commits and pushes of verified non-secret project source to `https://github.com/bilalsatti12/youtube-automation-agent.git` on `master`.

For every task, inspect Git status and preserve existing work; implement and verify the requested changes; run relevant tests and lint; review every changed/new/untracked source file; commit all intended source, tests, safe configuration examples, scripts and documentation; push `master`; verify the remote SHA matches local HEAD; and report that SHA and push status.

Preserve the original public upstream as a fetch source. Never push to the original author's repository, force-push, reset history or overwrite unrelated work without explicit authorization. Exclude `.env`, API keys, OAuth credentials/tokens, runtime SQLite databases, generated/imported videos/audio/images, local backup archives, dependencies and private logs.

The current backup requirement is GitHub source preservation. This repository is public, so keep private channel research and strategy out of tracked files. Off-device cloud/external/encrypted backup setup is deferred by the creator. Do not request a destination/passphrase again or block development on off-device backup availability. GitHub source does not include the runtime database/media; make no claim of full disaster recovery.

## Mind Decode US manual production policy

The creator's permanent 30 October 2026 decision makes the existing Manual Google Flow content-review workspace the primary route. Narration determines ordered image shots within the existing production/scene database; there is no fixed creative image quota. Preserve all narration and child-shot associations, and use pagination/batched processing for long timelines. Keep FlowPilot optional and preserve its historical jobs/pairing without retries or state resets.

The versioned, explicitly reviewed `manual_identity_v1` policy uses a genuinely approved original identity front and references needed for each shot. It leaves the full canonical nine-reference Master lock intact. Exact-file rights, all personal visual checks and output viewing/listening still apply. Audio-duration measurements and text estimates must not be presented as verified word/cut alignment; final assembly requires reviewed timestamps for the actual narration and complete approved visual coverage. Never automatically invoke a paid image or voice provider.

See [Manual Google Flow shot production](docs/manual-flow-shot-production.md) for the creator workflow, timing limitations, identity/review boundaries and focused checks. Describe synthetic/offline tests, real desktop inspection and actual creator-approved output separately; an offline pass is not a live provider or browser success claim.
