// Finds and clicks a consent banner's "reject" button.
// First tries selectors for common consent platforms, then falls back to any
// visible button or link whose text looks like a reject option.

export const KNOWN_REJECT_SELECTORS = [
  { cmp: 'OneTrust', selector: '#onetrust-reject-all-handler' },
  { cmp: 'Cookiebot', selector: '#CybotCookiebotDialogBodyButtonDecline' },
  { cmp: 'Didomi', selector: '#didomi-notice-disagree-button' },
  { cmp: 'Usercentrics', selector: 'button[data-testid="uc-deny-all-button"]' },
  { cmp: 'Osano', selector: '.osano-cm-denyAll' },
  { cmp: 'CookieYes', selector: '.cky-btn-reject' },
  { cmp: 'Complianz', selector: '.cmplz-deny' },
  { cmp: 'Klaro', selector: '.cm-btn-decline' },
  { cmp: 'Termly', selector: '[data-tid="banner-decline"]' },
  { cmp: 'TrustArc', selector: '#truste-consent-required' },
  { cmp: 'Iubenda', selector: '.iubenda-cs-reject-btn' },
  { cmp: 'Quantcast Choice', selector: '.qc-cmp2-summary-buttons button[mode="secondary"]' },
  { cmp: 'Sourcepoint', selector: 'button[title="Reject All"], button[title="Reject all"]' },
];

export const REJECT_TEXT =
  /^\s*(reject( all)?( cookies)?|decline( all)?( cookies)?|deny( all)?|refuse( all)?|disagree|(use )?(only )?(strictly )?necessary( cookies)?( only)?|do not (sell|share)( my (personal )?information)?|opt[ -]out)\s*$/i;

async function tryClick(locator, onBeforeClick) {
  try {
    if ((await locator.count()) === 0) return false;
    const first = locator.first();
    if (!(await first.isVisible())) return false;
    onBeforeClick?.();
    await first.click({ timeout: 3000 });
    return true;
  } catch {
    return false;
  }
}

/**
 * @param {import('playwright').Page} page
 * @param {() => void} [onBeforeClick]  Called right before the click, so the caller
 *   can attribute requests the click triggers to the "after reject" phase.
 * @returns {Promise<{clicked: boolean, method?: string, frame?: string}>}
 */
export async function clickReject(page, onBeforeClick) {
  // Some platforms (Sourcepoint, TrustArc) render the banner in an iframe.
  const frames = page.frames();

  for (const frame of frames) {
    for (const { cmp, selector } of KNOWN_REJECT_SELECTORS) {
      if (await tryClick(frame.locator(selector), onBeforeClick)) {
        return { clicked: true, method: `${cmp} (${selector})`, frame: frame.url() };
      }
    }
  }

  for (const frame of frames) {
    for (const role of ['button', 'link']) {
      if (await tryClick(frame.getByRole(role, { name: REJECT_TEXT }), onBeforeClick)) {
        return { clicked: true, method: `text match (${role})`, frame: frame.url() };
      }
    }
  }

  return { clicked: false };
}
