# Development roadmap

Checked items identify a specific delivered change described below. Open items still have unfinished work. Run `npm test` and review partial and skipped groups before making release claims.

| Phase | Reproducible evidence | Remaining validation |
| --- | --- | --- |
| Reliability | [Installation checks](../scripts/doctor.js), [short MP4 render](../examples/render-storyboard.js), [upload recovery](../scripts/tests/upload-receipt.js) | Windows recognition and authorized provider tests |
| AI intelligence | [Approval and audience evidence](../scripts/tests/learning-evidence.js), [direct Claude contract](../scripts/tests/claude-contract.js) | Live model access, longer-term learning and research evaluation |
| Content quality | [Thumbnail and repetition checks](../scripts/tests/quality-privacy.js), [source review](../scripts/tests/review-boundaries.js) | Editorial review, performance against real audience data |
| Security and scale | [Log filters](../utils/logger.js), [isolation guide](operations.md), [setup navigation](../scripts/tests/dashboard-navigation.js) | Comprehensive review, concurrent load and recovery drills |
| Community | [Runnable MP4 demo](../examples/README.md#render-a-local-mp4), [contributor guide](../CONTRIBUTING.md) | Independent reproduction and user feedback |

The repetition check compares long sentences within a script. A separate [local comparison](../scripts/tests/studio-integrity.js) uses eight-word phrases from the first 30,000 characters of up to 12 other production snapshots. Neither check can certify originality across channels. Thumbnail warnings describe image properties, not predicted clicks. The installation check creates an in-memory database and decodes a small PNG locally.

### What to reproduce

- Run the sunrise demo with three images. At 30 fps a three-second request should produce 90 frames. Short cuts no longer require two seconds per still.
- Run [planning fixtures](../scripts/tests/plan-evidence.js) through `npm test`. The offline planner can use an approved audience request, skips recent duplicate topics, and gives the script writer an angle and rationale. External research and creator approvals are separate.
- Test experiments with a missing control, invalid impressions or missing thumbnail evidence. These cases must not select a winner. An unmeasured thumbnail should not receive a low-CTR warning.
- Use the [local operations guide](operations.md) to check a running server. Credential writes replace local files only after the new contents are written and synced. The log filters cover common patterns and cannot guarantee that an arbitrary error message is safe to share.

### Further checks

- Compare [the same three-shot fixture](../examples/render-storyboard.js) before and after bounding FFmpeg filter threads. Verify frame count and decoded frames as well as elapsed time. Performance depends on the host and media.
- [Research fixtures](../scripts/tests/plan-evidence.js) deduplicate repeated trending videos and count unique source URLs and named publishers. Multiple links from one publisher do not establish independent confirmation.
- [Story review](../scripts/tests/quality-privacy.js) flags missing actions and repeated actions across illustrated story scenes. It leaves explanatory diagrams alone. The creator decides whether a callback is intentional.
- The dashboard rejects non-loopback startup without an API key. See [security scope](../SECURITY.md) before deployment.

## Phase 1: Platform Reliability

- [x] Improve installation and onboarding.
- [x] Expand automated test coverage.
- [x] Improve application diagnostics.
- [x] Strengthen provider integrations.
- [x] Optimize video rendering performance.
- [x] Improve failure recovery.

## Phase 2: Advanced AI Intelligence

- [x] Improve multi-agent collaboration.
- [x] Expand autonomous research capabilities.
- [x] Strengthen evidence-based reasoning.
- [x] Improve audience understanding.
- [x] Enhance content originality checks.
- [x] Explore direct Anthropic Claude integration.
- [x] Improve long-term learning capabilities.

## Phase 3: Content Quality and Optimization

- [x] Improve thumbnail analysis.
- [x] Enhance storytelling intelligence.
- [x] Expand scene-level retention analysis.
- [x] Improve content quality evaluation.
- [x] Strengthen factual verification.
- [x] Expand controlled growth experiments.

## Phase 4: Security and Scalability

- [ ] Conduct comprehensive security reviews.
- [x] Improve credential management.
- [x] Optimize resource consumption.
- [x] Explore multi-channel management.
- [x] Improve deployment flexibility.
- [x] Expand monitoring and recovery systems.

## Phase 5: Open-Source Community Growth

- [x] Improve contributor documentation.
- [x] Publish reproducible production examples.
- [x] Expand developer resources.
- [x] Encourage community contributions.
- [x] Establish transparent project milestones.
- [x] Explore additional AI integrations.
