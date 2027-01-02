const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(
  path.join(__dirname, '../../dashboard/visual-production.js'),
  'utf8'
);

const escapeHTML = (value) => String(value ?? '')
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;')
  .replaceAll("'", '&#39;');

const context = vm.createContext({
  window: {},
  document: {
    addEventListener: () => {},
    querySelector: () => null,
    querySelectorAll: () => [],
  },
  $: () => null,
  ui: {},
  api: async () => ({}),
  escapeHTML,
  showToast: () => {},
  openContent: async () => {},
  refreshContentDialog: async () => {},
  navigator: {},
  renderFlowpilotQC: () => '',
  renderCharacterReferencePanel: () => '',
  encodeURIComponent,
  Boolean,
  Object,
  String,
  Math,
});

vm.runInContext(source, context);

const item = {
  id: 'p1" onclick="alert(1)',
  checklists: { editorial: [], thumbnail: [], output: [] },
  assets: {
    visualProof: {
      characterMasterId: 'm1',
      continuity: 'ok',
      sourceUrls: [],
      approvedLessonIds: [],
      thumbnails: [
        {
          id: 'b1" onmouseover="alert(2)',
          label: 'Brief 1',
          question: 'Q',
          composition: 'C',
          characterProps: 'P',
          contrast: 'Hi',
          background: 'BG',
          palette: 'Red',
          text: 'T',
          complementarity: 'Yes',
          flowPrompt: 'Prompt',
          status: 'draft',
          asset: { sha256: 'abc" onerror="alert(3)' },
        },
      ],
      outputQC: {
        width: 1920,
        height: 1080,
        fps: 30,
        duration: 50,
        peakDb: -1,
        frames: [{ seconds: 1.5 }],
      },
    },
  },
};

const html = context.renderVisualProofExtras(item);
assert.ok(!html.includes('onclick="alert(1)"'), 'item.id must be escaped in data-proof-id');
assert.ok(!html.includes('onmouseover="alert(2)"'), 'brief.id must be escaped in data-thumbnail-brief');
assert.ok(!html.includes('onerror="alert(3)"'), 'asset.sha256 must be escaped in thumbnail img src');
assert.ok(html.includes('data-proof-id="p1&quot; onclick=&quot;alert(1)"'));
assert.ok(html.includes('/api/visual-production/proofs/p1%22%20onclick%3D%22alert(1)/thumbnails/b1%22%20onmouseover%3D%22alert(2)?v=abc%22%20onerror%3D%22alert(3)'));
assert.ok(html.includes('/api/visual-production/proofs/p1%22%20onclick%3D%22alert(1)/frames/0'));

console.log('visual-production-escape-proof-ids: PASS');
