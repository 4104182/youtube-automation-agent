const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { ShortsRepurposingService } = require('../../utils/shorts-repurposing-service');

module.exports = async function testShortsCaptionPath() {
  if (spawnSync('ffmpeg', ['-version']).status !== 0) {
    return;
  }
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'short-caption-path-'));
  try {
    const service = new ShortsRepurposingService(null, null, { logger: {} });
    const directoryNames = ["Studio's demo", 'Normal path'];
    // Windows doesn't allow a colon in a directory name
    if (process.platform !== 'win32') {
      directoryNames.push('Part 1: intro', 'Demo: part 1: intro');
    }
    for (const directoryName of directoryNames) {
      const directory = path.join(temp, directoryName);
      fs.mkdirSync(directory, { recursive: true });
      const captionsPath = path.join(directory, 'captions.srt');
      fs.writeFileSync(captionsPath, '1\n00:00:00,000 --> 00:00:01,000\nHello\n');
      for (const layout of ['crop', 'stacked', 'blur']) {
        const filter = service.videoFilter(layout, captionsPath);
        const result = spawnSync('ffmpeg', [
          '-v', 'error', '-f', 'lavfi', '-i', 'color=c=black:s=1080x1920:d=1',
          '-filter_complex', filter, '-map', '[shortv]', '-frames:v', '1', '-f', 'null', '-'
        ], { encoding: 'utf8', timeout: 30000 });
        assert.equal(result.status, 0, `${directoryName} / ${layout}: ${result.stderr}`);
        assert.ok(filter.includes('subtitles='));
      }
    }
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
};

if (require.main === module) {
  module.exports().then(() => console.log('Shorts caption path checks passed.')).catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}
