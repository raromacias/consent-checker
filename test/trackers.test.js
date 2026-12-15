import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classifyRequest, classifyCookie } from '../src/trackers.js';

test('matches a tracker host and its subdomains', () => {
  assert.equal(classifyRequest('https://www.google-analytics.com/g/collect').name, 'Google Analytics');
  assert.equal(classifyRequest('https://region1.google-analytics.com/g/collect').name, 'Google Analytics');
});

test('does not match lookalike hosts', () => {
  assert.equal(classifyRequest('https://notgoogle-analytics.com/x'), null);
  assert.equal(classifyRequest('https://example.com/google-analytics.com'), null);
});

test('respects path rules on shared hosts', () => {
  assert.equal(classifyRequest('https://www.facebook.com/tr/?id=1').name, 'Meta Pixel');
  assert.equal(classifyRequest('https://www.facebook.com/somepage'), null);
  assert.equal(classifyRequest('https://www.google.com/search?q=x'), null);
});

test('flags Google Consent Mode pings sent with storage denied', () => {
  assert.equal(classifyRequest('https://www.google-analytics.com/g/collect?gcs=G100').consentModeDenied, true);
  assert.equal(classifyRequest('https://www.google-analytics.com/g/collect?gcs=G111').consentModeDenied, false);
});

test('ignores URLs that do not parse', () => {
  assert.equal(classifyRequest('not a url'), null);
});

test('recognizes tracking cookies by name', () => {
  assert.equal(classifyCookie('_ga'), 'Google Analytics');
  assert.equal(classifyCookie('_ga_ABC123'), 'Google Analytics');
  assert.equal(classifyCookie('_fbp'), 'Meta Pixel');
  assert.equal(classifyCookie('_hjSessionUser_1'), 'Hotjar');
  assert.equal(classifyCookie('session_id'), null);
});
