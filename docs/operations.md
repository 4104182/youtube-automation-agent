# Local operation and channel isolation

## Test a clean installation

Use an empty working directory and a supported Node.js release. Run `npm ci`, `npx playwright install chromium` and `npm run doctor`. The last command exits with status 1 if any local prerequisite fails. A successful check does not authorize uploads or check API keys.

To test a second instance on a different local port, run these commands in separate terminals on the same machine from a clean checkout without credentials.

```bash
STUDIO_SETUP_MODE=true PORT=3879 npm start
```

```bash
PORT=3879 npm run doctor -- --health
STUDIO_ACCEPTANCE_URL=http://127.0.0.1:3879 node scripts/tests/dashboard-navigation.js
```

These examples use a POSIX shell. The optional health probe contacts only the local loopback port, rejects redirects and times out after four seconds. It accepts Setup Mode as a working offline state. The navigation test requires Setup Mode. It restricts requests to local GETs, checks disabled generation controls and exercises mobile and desktop navigation. Stop the server after testing.

## Multiple channels

The dashboard operates one channel context at a time. Changing a port alone does not separate data. For separate channels use independent installations under isolated OS accounts, each with its own private configuration, SQLite database, media, backups and loopback port. Never share tokens or reuse a production database as a test fixture. Verify the active channel before a connected action. A shared multi-tenant dashboard is outside the verified scope.

## Recovery and publication checks

1. Check `/health` on the chosen loopback port. Confirm Setup Mode before an offline test.
2. Run `npm run backup:status` to inspect local backup status. Rehearse restoration in a disposable copy, never over the live database.
3. If an upload response lacks a usable ID, compare the channel inventory against the intended file before considering another attempt. Do not retry an uncertain upload automatically.
4. For an authorized integration test, confirm the exact channel and test file first. Use a private upload with no scheduled publication. Verify the returned ID, processing, playback, metadata, privacy and local record. A public release or deletion requires a separate decision.
