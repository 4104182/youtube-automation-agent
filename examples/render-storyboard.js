// An offline render fixture using original geometric artwork and no provider calls.
const fs = require('node:fs/promises');
const path = require('node:path');
const sharp = require('sharp');
const { AIVideoGenerator } = require('../utils/ai-video-generator');
const { getMediaDuration, runFFmpeg } = require('../utils/ffmpeg');

async function main() {
  const root = path.resolve(__dirname, '../temp');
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
  await runFFmpeg(['-v', 'error', '-xerror', '-i', output, '-f', 'null', '-']);
  console.log('Decoded silent demo:', output, seconds, 'seconds');
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
