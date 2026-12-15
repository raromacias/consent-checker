import { chromium } from 'playwright';
import { classifyRequest, classifyCookie } from './trackers.js';
import { clickReject } from './reject.js';

const PHASES = ['before-choice', 'after-reject', 'after-reload'];

async function launchBrowser(headless) {
  try {
    return await chromium.launch({ headless });
  } catch (err) {
    // No bundled Chromium (npx playwright install chromium not run yet):
    // fall back to an installed Google Chrome.
    try {
      return await chromium.launch({ headless, channel: 'chrome' });
    } catch {
      throw err;
    }
  }
}

/**
 * Loads a site, rejects consent, and records which trackers fire.
 *
 * @param {string} url
 * @param {object} [opts]
 * @param {number} [opts.settleMs=5000]  How long to watch traffic in each phase.
 * @param {boolean} [opts.headless=true]
 * @param {(url: URL) => boolean} [opts.stubRequest]  Answer matching requests with an
 *   empty response instead of sending them (used by the tests to stay offline).
 */
export async function checkConsent(url, opts = {}) {
  const { settleMs = 5000, headless = true, stubRequest } = opts;
  const browser = await launchBrowser(headless);
  const context = await browser.newContext({ locale: 'en-US' });

  if (stubRequest) {
    await context.route('**/*', (route) => {
      const u = new URL(route.request().url());
      return stubRequest(u) ? route.fulfill({ status: 204, body: '' }) : route.continue();
    });
  }

  let phase = PHASES[0];
  const hits = [];
  context.on('request', (req) => {
    const tracker = classifyRequest(req.url());
    if (tracker) hits.push({ phase, url: req.url(), ...tracker });
  });

  const page = await context.newPage();
  let reject;
  let cookies = [];
  try {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(settleMs);

    // Switch phase just before the click: a leaky banner often fires
    // trackers from the Reject click handler itself.
    reject = await clickReject(page, () => {
      phase = PHASES[1];
    });
    phase = PHASES[1];
    await page.waitForTimeout(settleMs);

    // A reload shows whether the choice sticks on the next pageview.
    phase = PHASES[2];
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(settleMs);
    cookies = await context.cookies();
  } finally {
    await browser.close();
  }

  const trackingCookies = cookies
    .map((c) => ({ name: c.name, domain: c.domain, tracker: classifyCookie(c.name) }))
    .filter((c) => c.tracker);

  return summarize({ url, reject, hits, trackingCookies });
}

export function summarize({ url, reject, hits, trackingCookies }) {
  const byPhase = {};
  for (const p of PHASES) {
    const inPhase = hits.filter((h) => h.phase === p);
    const grouped = new Map();
    for (const h of inPhase) {
      const key = `${h.name}|${h.consentModeDenied}`;
      const g = grouped.get(key) ?? {
        name: h.name,
        category: h.category,
        consentModeDenied: h.consentModeDenied,
        requests: 0,
        example: h.url,
      };
      g.requests += 1;
      grouped.set(key, g);
    }
    byPhase[p] = [...grouped.values()];
  }

  const isViolation = (t) => t.category !== 'tag-manager' && !t.consentModeDenied;
  const violations = [...byPhase['after-reject'], ...byPhase['after-reload']].filter(isViolation);
  const violatingTrackers = [...new Set(violations.map((v) => v.name))];

  let verdict;
  if (!reject?.clicked) verdict = 'no-reject-button';
  else if (violatingTrackers.length || trackingCookies.length) verdict = 'fail';
  else verdict = 'pass';

  return { url, verdict, reject, violatingTrackers, phases: byPhase, trackingCookies };
}
