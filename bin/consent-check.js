#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { checkConsent } from '../src/checker.js';
import { formatReport } from '../src/report.js';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    json: { type: 'boolean', default: false },
    wait: { type: 'string', default: '5000' },
    headed: { type: 'boolean', default: false },
    help: { type: 'boolean', short: 'h', default: false },
  },
});

if (values.help || positionals.length !== 1) {
  console.log(`Usage: consent-check <url> [--json] [--wait ms] [--headed]

Loads <url> in a fresh browser, clicks the consent banner's Reject button,
reloads, and lists the trackers that still fire.

  --json     Print the full result as JSON
  --wait     Milliseconds to watch traffic in each phase (default 5000)
  --headed   Show the browser window

Exit codes: 0 pass, 1 trackers fired after Reject, 2 no Reject button found, 3 error`);
  process.exit(values.help ? 0 : 3);
}

let url = positionals[0];
if (!/^https?:\/\//i.test(url)) url = `https://${url}`;

try {
  const result = await checkConsent(url, {
    settleMs: Number(values.wait),
    headless: !values.headed,
  });
  console.log(values.json ? JSON.stringify(result, null, 2) : formatReport(result));
  process.exit({ pass: 0, fail: 1, 'no-reject-button': 2 }[result.verdict]);
} catch (err) {
  console.error(`Error: ${err.message}`);
  process.exit(3);
}
