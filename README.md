# consent-checker

[![test](https://github.com/raromacias/consent-checker/actions/workflows/test.yml/badge.svg)](https://github.com/raromacias/consent-checker/actions/workflows/test.yml)

**Does a website really stop tracking you when you click "Reject"?**

`consent-check` opens any website in a fresh browser, records every request to known
analytics and ad trackers, clicks the cookie banner's Reject button, reloads the page,
and tells you which trackers kept firing.

```
$ node bin/consent-check.js https://example.com

Consent check: https://example.com

Reject button: clicked via text match (button)

Before any choice:
  - Google Analytics (analytics), 1 request
  - Google Analytics (analytics), 1 request  [Consent Mode cookieless ping, not counted]

After clicking Reject:
  - Meta Pixel (advertising), 1 request

After reloading the page:
  - Google Analytics (analytics), 1 request
  - Google Analytics (analytics), 1 request  [Consent Mode cookieless ping, not counted]

Tracking cookies at the end:
  - _fbp on example.com (Meta Pixel)

FAIL: still tracking after Reject: Meta Pixel, Google Analytics
```

*(Output from the "leaky" test fixture in `test/fixtures/`, with the URL shortened.)*

## Why

Cookie banners are everywhere, and privacy laws like GDPR in Europe and CCPA/CPRA in
California expect "Reject" to mean reject. In practice, tags are often wired up so that
an ad pixel fires from the banner's own click handler, or analytics loads again on the
next page view. Those bugs are invisible unless you watch the network. This tool watches
it for you, in about 20 seconds per site.

## Quick start

Requires Node.js 18.18 or later.

```bash
git clone https://github.com/raromacias/consent-checker.git
cd consent-checker
npm install
npx playwright install chromium   # one-time browser download
node bin/consent-check.js https://www.example.com
```

If you skip the Chromium download, the tool falls back to your installed Google Chrome.

### Options

| Flag | What it does |
| --- | --- |
| `--json` | Print the full result as JSON (every phase, every tracker, an example URL for each) |
| `--wait <ms>` | How long to watch traffic in each phase. Default `5000` |
| `--headed` | Show the browser window so you can watch it work |

### Exit codes

| Code | Meaning |
| --- | --- |
| `0` | Pass: no trackers fired and no tracking cookies were set after Reject |
| `1` | Fail: trackers fired or tracking cookies were set after Reject |
| `2` | No Reject button found |
| `3` | Error (bad URL, page did not load, and so on) |

The exit codes make it usable in CI: run it against your own staging site on every
deploy and fail the build if a tag change breaks consent.

## How it works

1. **Before any choice.** Loads the page in a clean browser profile (no cookies) and logs
   requests to tracker hosts.
2. **Reject.** Looks for the Reject button in the page and in every iframe. It first tries
   the selectors of common consent platforms (OneTrust, Cookiebot, Didomi, Usercentrics,
   Osano, CookieYes, TrustArc, Sourcepoint and others), then falls back to any visible
   button or link labeled like "Reject all", "Decline", "Deny" or "Necessary only".
   Requests fired by the click itself count as after Reject.
3. **After Reject.** Keeps watching the network on the same page.
4. **After reload.** Reloads to check that the choice sticks on the next page view.
5. **Cookies.** Lists any known tracking cookies (`_ga`, `_fbp`, `_hj*` and so on) left
   in the browser at the end.

Two kinds of traffic are reported but never counted as violations:

- **Tag managers** such as Google Tag Manager, which load other tags but don't track on their own.
- **Google Consent Mode pings** sent with storage denied (`gcs=G100`). These cookieless
  pings are how Consent Mode is designed to work, so they are flagged separately instead
  of being called a failure.

## Use it as a library

```js
import { checkConsent } from 'consent-checker/src/checker.js';

const result = await checkConsent('https://www.example.com', { settleMs: 3000 });
console.log(result.verdict);            // 'pass' | 'fail' | 'no-reject-button'
console.log(result.violatingTrackers);  // ['Meta Pixel', ...]
```

## Adding trackers

The tracker and cookie lists live in [`src/trackers.js`](src/trackers.js). Each tracker is
a host (subdomains match too) plus an optional path pattern for shared hosts like
`facebook.com/tr`. Pull requests with new trackers or consent platforms are welcome.

## Tests

```bash
npm test
```

The end-to-end tests serve small fixture sites from `test/fixtures/` (one that honors
Reject, one that leaks, one with a banner in an iframe, and so on) and run the real
checker against them in a real browser. Tracker requests are answered locally, so the
tests never touch the network.

## Limitations

- It only knows the trackers in its list. Unknown or first-party (server-side) tracking
  won't show up.
- Some banners hide Reject behind a "Manage preferences" screen. Those report as
  "no Reject button found" for now.
- Sites behind bot protection may block headless browsers. Try `--headed`.
- Results depend on your location: many sites only show a banner to visitors from the EU
  or certain US states.

This is a testing tool, not legal advice.

## License

MIT
