'use strict';

// Shared by the local dashboard and the offline shot planner.
function readStoryboard(data) {
  if (data?.format !== 'youtube-automation-agent-storyboard-demo' || data.schemaVersion !== 2) {
    throw new Error('Choose a version 2 JSON export from the live demo.');
  }
  if (!Array.isArray(data.shots) || !data.shots.length || data.shots.length > 500 ||
      (data.totalShots !== undefined && data.totalShots !== data.shots.length)) {
    throw new Error('Expected 1–500 shots matching the exported count.');
  }
  return data.shots.map((shot, index) => {
    const scene = index + 1;
    const prefix = 'Check scene ' + scene + ': ';
    if (!shot || typeof shot !== 'object' || Array.isArray(shot)) {
      throw new Error(prefix + 'expected a scene object.');
    }
    if (shot.scene !== scene) throw new Error(prefix + 'scene number is out of order.');
    if (typeof shot.text === 'string' && shot.text.includes('\0')) {
      throw new Error(prefix + 'text cannot contain a NUL character.');
    }
    if (typeof shot.text !== 'string' || !shot.text.trim() || shot.text.length > 10000) {
      throw new Error(prefix + 'text must contain 1–10000 characters and cannot be blank.');
    }
    if (typeof shot.frameKind === 'string' && shot.frameKind.includes('\0')) {
      throw new Error(prefix + 'frameKind cannot contain a NUL character.');
    }
    if (typeof shot.frameKind !== 'string' || !shot.frameKind.trim() || shot.frameKind.length > 100) {
      throw new Error(prefix + 'frameKind must contain 1–100 characters and cannot be blank.');
    }
    if (!Number.isFinite(shot.durationSec) || shot.durationSec <= 0) {
      throw new Error(prefix + 'durationSec must be a positive finite number.');
    }
    return { id: 'demo-' + scene, scriptText: shot.text.trim(),
      frameKind: shot.frameKind, estimatedSeconds: shot.durationSec };
  });
}

if (typeof module !== 'undefined') {
  module.exports = readStoryboard;
} else {
  const picker = document.querySelector('#storyboard-file');
  const status = document.querySelector('#storyboard-status');
  const output = document.querySelector('#storyboard-script');
  const list = document.querySelector('#storyboard-scenes');
  const copy = document.querySelector('#copy-narration');
  const clear = document.querySelector('#clear-storyboard');
  output.dir = 'auto';

  const filter = document.createElement('label');
  const search = document.createElement('input');
  search.type = 'search';
  search.id = 'storyboard-search';
  search.dir = 'auto';
  search.autocomplete = 'off';
  search.setAttribute('aria-controls', list.id);
  filter.append('Search scene labels and narration', search);
  const count = document.createElement('p');
  count.id = 'storyboard-count';
  count.className = 'muted-copy';
  count.setAttribute('role', 'status');
  const navigation = document.createElement('div');
  const previous = document.createElement('button');
  const next = document.createElement('button');
  const position = document.createElement('span');
  position.setAttribute('role', 'status');
  for (const [button, label] of [[previous, 'Previous match'], [next, 'Next match']]) {
    button.type = 'button';
    button.textContent = label;
    button.setAttribute('aria-controls', list.id);
  }
  navigation.append(previous, position, next);
  let visibleRows = [];
  let activeIndex = -1;
  function selectMatch(index, scroll = false) {
    activeIndex = index;
    previous.disabled = index <= 0;
    next.disabled = index < 0 || index >= visibleRows.length - 1;
    position.textContent = index < 0 ? 'No matches' : 'Match ' + (index + 1) + ' of ' + visibleRows.length;
    for (const row of list.children) row.removeAttribute('aria-current');
    const row = visibleRows[index];
    if (row) {
      row.setAttribute('aria-current', 'true');
      if (scroll) row.scrollIntoView({ block: 'nearest' });
    }
  }
  previous.addEventListener('click', () => selectMatch(activeIndex - 1, true));
  next.addEventListener('click', () => selectMatch(activeIndex + 1, true));
  list.before(filter, count, navigation);
  list.style.maxHeight = '40vh';
  list.style.overflow = 'auto';
  list.style.paddingLeft = '4ch';

  const download = document.createElement('button');
  download.type = 'button';
  download.id = 'download-narration';
  download.className = copy.className;
  download.textContent = 'Download narration';
  copy.after(download);
  showPreview(false);

  function isolatedText(value) {
    const text = document.createElement('bdi');
    text.dir = 'auto';
    text.style.whiteSpace = 'pre-wrap';
    text.textContent = value;
    return text;
  }

  function searchText(value) {
    return value.normalize('NFC').toLowerCase();
  }

  function filterScenes() {
    const query = searchText(search.value);
    let matches = 0;
    for (const row of list.children) {
      row.hidden = query !== '' && !Array.from(row.children).some(field =>
        searchText(field.textContent).includes(query));
      if (!row.hidden) matches++;
    }
    visibleRows = Array.from(list.children).filter(row => !row.hidden);
    selectMatch(matches ? 0 : -1);
    count.textContent = matches + ' of ' + list.childElementCount + ' scenes. Copy and download include all scenes.';
  }
  search.addEventListener('input', filterScenes);

  function showPreview(visible) {
    search.value = '';
    for (const control of [filter, count, navigation, output, copy, download, clear]) control.hidden = !visible;
    if (visible) filterScenes();
    else count.textContent = '';
  }

  download.addEventListener('click', () => {
    if (download.disabled || !output.value) return;
    const link = document.createElement('a');
    const url = URL.createObjectURL(new window.Blob([output.value], { type: 'text/plain;charset=utf-8' }));
    try {
      link.href = url;
      link.download = 'narration.txt';
      document.body.append(link);
      link.click();
    } finally {
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  });
  clear.addEventListener('click', () => {
    if (clear.disabled || output.hidden) return;
    list.replaceChildren();
    output.value = '';
    picker.value = '';
    showPreview(false);
    status.textContent = 'Storyboard preview cleared.';
    picker.focus();
  });
  copy.addEventListener('click', async () => {
    const text = output.value;
    if (!text || copy.disabled) return;
    const restoreFocus = document.activeElement === copy;
    copy.disabled = true;
    clear.disabled = true;
    picker.disabled = true;
    try {
      await window.navigator.clipboard.writeText(text);
      status.textContent = 'Narration copied. Timing is estimated.';
      copy.disabled = false;
      if (restoreFocus && document.activeElement === document.body) copy.focus();
    } catch {
      output.focus();
      output.select();
      status.textContent = 'Clipboard unavailable. Narration selected. Press Ctrl+C or Command+C to copy.';
    } finally {
      picker.disabled = false;
      copy.disabled = false;
      clear.disabled = false;
    }
  });
  picker.addEventListener('change', async () => {
    const file = picker.files[0];
    if (!file) return;
    picker.disabled = true;
    download.disabled = true;
    copy.disabled = true;
    clear.disabled = true;
    try {
      if (file.size > 1048576) throw new Error('Choose a JSON file up to 1 MiB.');
      const bytes = await file.arrayBuffer();
      let source;
      try {
        source = new window.TextDecoder('utf-8', { fatal: true }).decode(bytes);
      } catch {
        throw new Error('Expected a UTF-8 encoded storyboard.');
      }
      const scenes = readStoryboard(JSON.parse(source));
      const rows = scenes.map((scene, index) => {
        const row = document.createElement('li');
        row.value = index + 1;
        row.append(isolatedText(scene.frameKind), ' · ~' + scene.estimatedSeconds + 's — ', isolatedText(scene.scriptText));
        return row;
      });
      list.replaceChildren(...rows);
      output.value = scenes.map(scene => scene.scriptText).join('\n\n');
      showPreview(true);
      const total = scenes.reduce((sum, scene) => sum + scene.estimatedSeconds, 0);
      const seconds = Number(total.toFixed(3));
      status.textContent = scenes.length + ' scenes imported. Estimated duration: ' + seconds +
        ' seconds. Copy or download the narration before leaving.';
    } catch (error) {
      status.textContent = 'Import failed. ' + (error instanceof SyntaxError ? 'Invalid JSON.' : error.message) +
        (output.hidden ? '' : ' Previous storyboard retained.');
    } finally {
      download.disabled = false;
      copy.disabled = false;
      clear.disabled = false;
      picker.value = '';
      picker.disabled = false;
    }
  });
}
