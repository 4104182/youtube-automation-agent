# Dashboard accessibility

The local dashboard should work with a keyboard, visible focus, and reduced motion. On a fresh page, press **Tab** and **Enter** to skip navigation and focus the current workspace. This preserves the selected view. The dashboard follows the operating system's reduced-motion preference.

## Verification and limits

The Setup Mode navigation check covers Chromium at 390 and 1440 CSS pixels, the skip control, view changes, history, refresh and horizontal overflow. With a local Setup Mode instance running, use `node scripts/tests/dashboard-navigation.js`. The check only permits read requests to the selected local instance.

Screen reader usability, touch devices, high zoom and other browsers need direct review. No formal accessibility conformance is claimed. Draft subtitle times are based on text and need review against actual speech.

## Report a barrier

[Open a bug report](https://github.com/bilalsatti12/youtube-automation-agent/issues/new?template=bug_report.yml). Include the view name, browser, zoom, input method or assistive technology, steps and expected result. Sample data is enough. Remove account details, tokens and channel data.

## Recover from a failed storyboard replacement with the keyboard

Use a local Setup Mode dashboard with disposable files. Before starting, save a local `invalid.json` containing only an opening brace.

1. In **Overview**, Tab to **Import storyboard JSON**, then press Enter to expand it. Tab to **Storyboard file**. Press Space to open the file picker and choose the repository's `examples/storyboard.json`.
2. Check that the status reports three imported scenes. Tab to the narration field and note its text.
3. Return to **Storyboard file** and select `invalid.json`. The status should read “Import failed. Invalid JSON. Previous storyboard retained.” Check that the narration is still present and unchanged.
4. Choose the original example file again. The import status should return to three scenes, with the same narration.
5. If you use a screen reader and any status is silent or repeated, report the reader, browser, operating system, and the exact step. Include what the page displayed and what the reader announced.
