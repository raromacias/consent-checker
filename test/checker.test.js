// End-to-end tests: serve local fixture pages and run the real checker
// against them in a real browser. Requests to tracker hosts are answered
// locally with an empty response, so the tests never leave the machine.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { checkConsent } from '../src/checker.js';

const FIXTURES = new URL('./fixtures/', import.meta.url);
let server;
let base;

before(async () => {
  server = createServer(async (req, res) => {
    try {
      const name = new URL(req.url, 'http://x').pathname.slice(1);
      if (!/^[\w-]+\.html$/.test(name)) throw new Error('bad path');
      const body = await readFile(new URL(name, FIXTURES));
      res.writeHead(200, { 'content-type': 'text/html' }).end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(() => server.close());

const run = (page) =>
  checkConsent(`${base}/${page}`, {
    settleMs: 400,
    stubRequest: (u) => u.hostname !== '127.0.0.1',
  });

test('passes a site that honors Reject', async () => {
  const r = await run('respectful.html');
  assert.equal(r.verdict, 'pass');
  assert.equal(r.reject.clicked, true);
  assert.deepEqual(r.violatingTrackers, []);
  assert.deepEqual(r.trackingCookies, []);
});

test('fails a site that keeps tracking after Reject', async () => {
  const r = await run('leaky.html');
  assert.equal(r.verdict, 'fail');
  assert.ok(r.violatingTrackers.includes('Meta Pixel'));
  assert.ok(r.violatingTrackers.includes('Google Analytics'), 'GA fires again after reload');
  assert.ok(r.trackingCookies.some((c) => c.name === '_fbp'));

  const before = r.phases['before-choice'];
  assert.ok(before.some((t) => t.name === 'Google Analytics' && !t.consentModeDenied));
  assert.ok(before.some((t) => t.name === 'Google Analytics' && t.consentModeDenied));
});

test('clicks a known consent platform button by its selector', async () => {
  const r = await run('platform.html');
  assert.equal(r.reject.clicked, true);
  assert.match(r.reject.method, /^OneTrust/);
});

test('finds a Reject button inside an iframe', async () => {
  const r = await run('iframe.html');
  assert.equal(r.reject.clicked, true);
  assert.match(r.reject.frame, /iframe-banner\.html$/);
});

test('reports when there is no Reject button', async () => {
  const r = await run('no-banner.html');
  assert.equal(r.verdict, 'no-reject-button');
});
