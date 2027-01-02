// An offline render fixture using original geometric artwork and no provider calls.
const { execFile } = require('node:child_process');
const fs = require('node:fs/promises');
const path = require('node:path');
const { promisify } = require('node:util');
const sharp = require('sharp');
const { getFFprobePath, getMediaDuration, runFFmpeg } = require('../utils/ffmpeg');

const execFileAsync = promisify(execFile);
const EXPECTED_WIDTH = 1920;
const EXPECTED_HEIGHT = 1080;

async function probeVideoStream(filePath, { ffprobePath = getFFprobePath(), timeoutMs = 30000 } = {}) {
  const probeInput = typeof filePath === 'string' && filePath.startsWith('-') && filePath !== '-'
    ? `./${filePath}`
    : filePath;
  let stdout;
  try {
    ({ stdout } = await execFileAsync(ffprobePath, [
      '-v', 'error',
      '-select_streams', 'v:0',
      '-show_entries', 'stream=codec_type,width,height',
      '-of', 'json',
      probeInput
    ], { timeout: timeoutMs, maxBuffer: 1024 * 1024 }));
  } catch (error) {
    if (error && error.code === 'ENOENT') {
      throw new Error(
        `Could not probe video stream because ffprobe (${ffprobePath}) is not available. ` +
        'Install FFmpeg/ffprobe on your PATH or set FFPROBE_PATH to your ffprobe executable.'
      );
    }
    if (error && (error.code === 'ETIMEDOUT' || error.killed)) {
      throw new Error(`ffprobe timed out after ${timeoutMs}ms while inspecting ${filePath}`);
    }
    const detail = String(error?.stderr || error?.message || error).trim();
    throw new Error(`ffprobe failed while inspecting ${filePath}: ${detail}`);
  }

  let parsed;
  try {
    parsed = JSON.parse(String(stdout || '{}'));
  } catch (error) {
    throw new Error(`ffprobe returned unreadable JSON for ${filePath}: ${error.message}`);
  }

  const stream = Array.isArray(parsed.streams)
    ? parsed.streams.find(entry => entry && entry.codec_type === 'video')
    : null;
  if (!stream) {
    throw new Error(`Expected a video stream in ${filePath}, but none was found`);
  }
  const width = Number(stream.width);
  const height = Number(stream.height);
  if (!Number.isInteger(width) || width <= 0 || !Number.isInteger(height) || height <= 0) {
    throw new Error(`Video stream in ${filePath} reported invalid dimensions (${stream.width}x${stream.height})`);
  }
  return { width, height };
}

async function verifyVideoDimensions(
  filePath,
  { expectedWidth = EXPECTED_WIDTH, expectedHeight = EXPECTED_HEIGHT, ffprobePath = getFFprobePath() } = {}
) {
  const { width, height } = await probeVideoStream(filePath, { ffprobePath });
  if (width !== expectedWidth || height !== expectedHeight) {
    throw new Error(`Expected ${expectedWidth}x${expectedHeight} video stream, measured ${width}x${height}`);
  }
  return { width, height };
}

async function main(args = [], root = path.resolve(__dirname, '../temp')) {
  if (args.length > 1 || (args.length && args[0] !== '--clean-stills')) {
    throw new Error('Usage: node examples/render-storyboard.js [--clean-stills]');
  }
  const { AIVideoGenerator } = require('../utils/ai-video-generator');
  await fs.mkdir(root, { recursive: true });
  const dir = await fs.mkdtemp(path.join(root, 'sunrise-'));
  const stills = [];
  for (const [index, sky] of ['#302b57', '#ba5356', '#fc9662'].entries()) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080">
      <rect width="1920" height="1080" fill="${sky}"/>
      <circle cx="${970 + index * 75}" cy="${730 - index * 215}" r="152" fill="#ffe6aa"/>
      <path d="M0 590L340 370L910 730L1540 480L1920 640V1080H0Z" fill="#493454"/>
      <path d="M0 510L850 880L1920 565V1080H0Z" fill="#211f39"/>
      <path d="M0 874H1920V1080H0Z" fill="#17172b"/>
      <path d="M900 892H1280M980 922H1200M1030 956H1150" stroke="${sky}" stroke-width="9"/>
    </svg>`;
    const file = path.join(dir, index + '.png');
    await sharp(Buffer.from(svg)).png().toFile(file);
    stills.push(file);
  }
  const output = path.join(dir, 'sunrise.mp4');
  await new AIVideoGenerator({}).renderSlidesToVideo(stills, 3, output);
  const seconds = await getMediaDuration(output);
  if (!(Math.abs(seconds - 3) < 0.08)) throw Error('Expected 3 seconds, measured ' + seconds);
  const { width, height } = await verifyVideoDimensions(output);
  await runFFmpeg(['-v', 'error', '-xerror', '-i', output, '-f', 'null', '-']);
  if (args.includes('--clean-stills')) {
    for (const file of stills) await fs.unlink(file);
  }
  console.log(`Decoded silent demo: ${output} ${seconds} seconds (${width}x${height})`);
  return output;
}

if (require.main === module) {
  main(process.argv.slice(2)).catch(error => { console.error(error.message); process.exitCode = 1; });
}

module.exports = {
  EXPECTED_WIDTH,
  EXPECTED_HEIGHT,
  probeVideoStream,
  verifyVideoDimensions,
  main
};
