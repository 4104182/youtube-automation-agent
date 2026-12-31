const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');

const { OAuthServer, escapeHtml: escapeOAuthHtml } = require('../../oauth-server');
const { ModernAuth, escapeHtml: escapeModernHtml } = require('../../modern-auth');

function request(port, reqPath) {
  return new Promise((resolve, reject) => {
    const req = http.get({ host: '127.0.0.1', port, path: reqPath }, (res) => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => { body += chunk; });
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body }));
    });
    req.on('error', reject);
  });
}

test('escapeHtml neutralizes HTML special characters', () => {
  const payload = `<script>alert("x"&'y')</script>`;
  const expected = '&lt;script&gt;alert(&quot;x&quot;&amp;&#39;y&#39;)&lt;/script&gt;';
  assert.equal(escapeOAuthHtml(payload), expected);
  assert.equal(escapeModernHtml(payload), expected);
});

test('OAuthServer escapes error query parameter in callback response', async () => {
  const srv = new OAuthServer();
  const server = await new Promise((resolve) => {
    const s = srv.app.listen(0, '127.0.0.1', () => resolve(s));
  });
  try {
    const { port } = server.address();
    const res = await request(port, '/auth/callback?error=%3Cscript%3Ealert(1)%3C%2Fscript%3E');
    assert.equal(res.status, 400);
    assert.ok(!res.body.includes('<script>'));
    assert.ok(res.body.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('ModernAuth escapes error query and token exchange error messages', async () => {
  const auth = new ModernAuth();
  let rejected;
  auth.rejectAuth = (err) => { rejected = err; };

  await auth.startTempServer(
    { uri: 'http://127.0.0.1:0/cb', hostname: '127.0.0.1', port: 0, pathname: '/cb' },
    { getToken: async () => { throw new Error('<img src=x onerror=alert(1)>'); } }
  );
  try {
    const { port } = auth.server.address();
    const errRes = await request(port, '/cb?error=%3Cscript%3Ealert(2)%3C%2Fscript%3E');
    assert.equal(errRes.status, 400);
    assert.ok(!errRes.body.includes('<script>'));
    assert.ok(errRes.body.includes('&lt;script&gt;alert(2)&lt;/script&gt;'));
    assert.ok(rejected instanceof Error);

    const tokRes = await request(port, '/cb?code=fake');
    assert.equal(tokRes.status, 500);
    assert.ok(!tokRes.body.includes('<img src=x'));
    assert.ok(tokRes.body.includes('&lt;img src=x onerror=alert(1)&gt;'));
  } finally {
    auth.cleanup();
  }
});
