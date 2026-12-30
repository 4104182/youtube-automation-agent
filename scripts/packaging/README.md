# Offline storyboard and caption tools

Use Node.js 22.9 or newer. This local package contains two commands and sample files. It has no runtime dependencies and no network, account or upload step.

## Try the included samples

In an already extracted archive, open the directory containing `package.json`.
Run the two scripts directly with Node.

```sh
node scripts/subtitle-drafts.js examples/train.txt
node scripts/import-storyboard.js examples/storyboard.json --text
```

The caption draft includes “Where was the last train?” and the shot list
starts with “Shot list · estimated timing in seconds”. The draft warning on
stderr is expected. It reminds you to compare the estimated times with audio.

From a folder containing your own files, run the installed commands. Choose new output filenames to avoid overwriting existing work.

```sh
draft-captions narration.txt 150 > draft.srt
draft-captions narration.txt 150 --vtt > draft.vtt
storyboard-plan export.json --text
storyboard-plan export.json > plan.json
```

Input is UTF-8 plain text for captions or a version 2 [storyboard export](https://youtube-automation-agent-lime.vercel.app/#demo) for planning. Caption pacing is estimated from words separated by spaces. Review against audio before use.

For a browser preview, put the VTT beside your own local MP4 and reference it with a subtitles track in a video element. Serve both from the same local HTTP origin. Use the correct language for your narration.

```html
<video controls src="sample.mp4">
  <track kind="subtitles" label="English" srclang="en" src="draft.vtt" default>
</video>
```

## Format a shot list as TSV in Node

From the extracted package directory, use the bundled storyboard.

```js
const { importPlan, tsvPlan } = require('.');
const storyboard = require('./examples/storyboard.json');
console.log(tsvPlan(importPlan(storyboard)));
```

The first row contains the column names. Each following row contains one
shot with its estimated start and end times in seconds.
