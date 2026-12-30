# Compare saved growth baselines

From the repository root, pass the earlier file first. The command reads
only the two files and compares the three repository totals. It leaves
traffic windows and referrers out of the report.

For a local example, save these two synthetic files as first.json and second.json.

```json
{"schemaVersion":1,"capturedAt":"2026-01-01T00:00:00Z","repository":{"fullName":"demo/sample","stars":4,"forks":3,"subscribers":2}}
```

```json
{"schemaVersion":1,"capturedAt":"2026-01-02T00:00:00Z","repository":{"fullName":"demo/sample","stars":6,"forks":2,"subscribers":2}}
```

```sh
node scripts/growth/compare-baselines.js first.json second.json
```

```text
2026-01-01T00:00:00Z → 2026-01-02T00:00:00Z
stars: +2
forks: -1
subscribers: 0
```

For machine-readable output, run `node scripts/growth/compare-baselines.js --json first.json second.json`.
The result contains the repository name, the capture times in `from` and `to`,
and numeric star, fork and subscriber changes in `deltas`.
