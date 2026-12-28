# Dashboard accessibility

The local dashboard should work with a keyboard, visible focus, and reduced motion. On a fresh page, press **Tab** and **Enter** to skip navigation and focus the current workspace. This preserves the selected view. The dashboard follows the operating system's reduced-motion preference.

## Verification and limits

The Setup Mode navigation check covers Chromium at 390 and 1440 CSS pixels, the skip control, view changes, history, refresh and horizontal overflow. With a local Setup Mode instance running, use `node scripts/tests/dashboard-navigation.js`. The check only permits read requests to the selected local instance.

Screen reader usability, touch devices, high zoom and other browsers need direct review. No formal accessibility conformance is claimed. Draft subtitle times are based on text and need review against actual speech.

## Report a barrier

[Open a bug report](https://github.com/bilalsatti12/youtube/issues/new?template=bug_report.yml). Include the view name, browser, zoom, input method or assistive technology, steps and expected result. Sample data is enough. Remove account details, tokens and channel data.
