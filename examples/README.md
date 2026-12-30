# Offline demo · Turn narration into shots

Run the real [narration planner](../utils/narration-shot-planner.js) on three sentences. All you need is Node.js and the [extracted source code](https://github.com/bilalsatti12/youtube-automation-agent/archive/refs/heads/master.zip). This example uses no API keys, database, network requests or installed packages.

## Run the example

Open a terminal in the folder containing `package.json`. Run `node`, paste the following JavaScript into the Node prompt and press Enter.

```js
const { buildShotPlan } = require('./utils/narration-shot-planner');
const plan = buildShotPlan([{
  id: 'desk',
  scriptText: 'The lamp goes out. A hand reaches for the switch. The room lights up.'
}]);
console.table(plan.shots.map(s => ({
  shot: s.position + 1,
  words: s.spokenText,
  seconds: s.duration
})));
console.log(plan.timingBasis);
```

| Shot | Words | Seconds |
| --- | --- | ---: |
| 1 | The lamp goes out. | 1.6 |
| 2 | A hand reaches for the switch. | 2.4 |
| 3 | The room lights up. | 1.6 |

The final line is `estimated_text`. The planner estimates timing from the words. To try another scene in the same session, run this expression with your own text.

```js
buildShotPlan([{ id: 'train', scriptText: 'The doors close. The train pulls away.' }]).shots.map(s => s.spokenText)
```

Type `.exit` to leave Node. For the next step, [open the dashboard](../README.md#getting-started) or read [how to review timing against a real recording](../docs/manual-flow-shot-production.md). The demo only plans shots. It generates no audio, images or video.

## Made with YouTube Automation Agent

Use the template below to submit a real finished video for the gallery. Only share material you have permission to publish. Keep simulated runs and planning estimates out of the gallery.

For each example, provide:

```markdown
## Video title

- Niche or prompt:
- Text provider and model:
- Image provider and model:
- TTS provider and model:
- Started at:
- Finished at:
- Elapsed generation time:
- Estimated API cost and calculation source:
- Human editing time:
- YouTube Automation Agent version or commit:
- Final video URL:
- Verification: non-simulated MP4 container signature confirmed
```

The preferred launch gallery contains three materially different niches and preserves truthful failures, retries, and manual edits in the notes.


## Render a local MP4

Install dependencies from the repository root with `npm ci`. The sample uses Sharp and the studio's local FFmpeg renderer. Run the command below from that same folder.

```bash
npm run demo:render
```

Open the printed path under `temp/sunrise-*/sunrise.mp4`. The sun should rise over the mountains in three shots. The file is silent, 1920 × 1080, 30 fps and three seconds long. Each run uses a fresh directory and keeps the three PNGs by default.

To keep only the video, run `npm run demo:render -- --clean-stills`. This removes the three PNGs from that run after the MP4 passes duration, dimensions and decoding checks. A failed render or verification leaves the stills available for troubleshooting. Earlier runs stay intact.

The [source](render-storyboard.js) checks the duration and decodes the entire MP4. To experiment, change the three sky colours and run it again. Missing provider warnings do not affect this local example. If it fails, run `npm run doctor` and include the failing check, Node version and operating system in your issue. Never include credentials.

## Storyboard `durationSec` vs. TSV narration timing

In `examples/storyboard.json`, the three scenes list `durationSec` values of `3`, `3.5`, and `3` seconds (`9.5` seconds total). Running `node scripts/import-storyboard.js examples/storyboard.json --tsv` outputs `0 → 2.4`, `2.4 → 5.2`, and `5.2 → 7.6` seconds (`7.6` seconds total).

- **Storyboard `durationSec` (`9.5s`):** The visual scene duration used by the storyboard preview.
- **TSV planner (`7.6s`):** A word-count-based narration estimate derived from `spoken_text` at the default speaking pace.
- Neither value measures actual recorded audio; replace them with real audio durations once voiceover is recorded.

## Check a reviewed narration alignment

Run this example in Node from the repository root. Start and end times are
seconds from the beginning of a three-second recording. The half-second
pause between segments is allowed. Each word and punctuation mark must be
covered in order.

```js
const { validateAlignment } = require('./utils/narration-shot-planner');
const text = 'Rain stops. Birds return.';
const segments = [
  { text: 'Rain stops.', start: 0, end: 1 },
  { text: 'Birds return.', start: 1.5, end: 3 }
];
console.log(validateAlignment(text, segments, 3).coverage.segmentCount);
try {
  validateAlignment(text, [segments[0], { ...segments[1], text: 'Birds.' }], 3);
} catch (error) {
  console.log(error.code);
}
```

The first call prints `2`. The second prints `INVALID_NARRATION_TIMING`
because it omits “return”. These synthetic times demonstrate the validator.
They provide no evidence of speech recognition or actual recording quality.

## Estimate subtitle timing for a ten-second voiceover

From the repository root, compare two drafts for the same narration.

```sh
node scripts/subtitle-drafts.js examples/train.txt 90
node scripts/subtitle-drafts.js examples/train.txt 150
```

| Words per minute | Final cue ends |
| --- | --- |
| 90 | 00:00:10,000 |
| 150 | 00:00:06,000 |

Both drafts use the same 15 words. At 90 words per minute, those words
take 10 seconds. At 150, they take 6 seconds. For a ten-second recording,
start with the slower estimate. Listen for pauses and adjust each cue to
the actual speech. Matching the total duration alone cannot align each line.
