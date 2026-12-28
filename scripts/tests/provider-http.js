// Exercise the SDK's HTTP serialization and error handling without a provider account.
const assert = require('node:assert/strict');
const http = require('node:http');
const { once } = require('node:events');
const { AITextService } = require('../../utils/ai-text-service');

module.exports = async function providerHTTPTests() {
  const requests = [];
  const server = http.createServer(async (req, res) => {
    let text = '';
    for await (const chunk of req) text += chunk;
    const body = JSON.parse(text);
    requests.push(body);
    const message = body.messages[0].content === 'invalid'
      ? 'max_completion_tokens must be positive'
      : 'temperature' in body ? 'Unsupported value: temperature'
        : 'max_completion_tokens' in body ? 'Unsupported parameter: max_completion_tokens' : null;
    res.writeHead(message ? 400 : 200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(message ? { error: { message } } : { choices: [{ message: { content: 'ok' } }] }));
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    const service = new AITextService({ aiProvider: { provider: 'openai', apiKey: 'offline-fixture' } });
    service.client.baseURL = 'http://127.0.0.1:' + server.address().port + '/v1';
    assert.equal(await service.generateText('sample', { maxTokens: 64 }), 'ok');
    assert.deepEqual(requests.map(r => ['temperature' in r, r.max_completion_tokens, r.max_tokens]), [
      [true, 64, undefined], [false, 64, undefined], [false, undefined, 64]
    ]);
    await assert.rejects(service.generateText('invalid'), /must be positive/);
    assert.equal(requests.length, 4);
  } finally {
    server.close();
  }
};
