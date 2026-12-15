const LABELS = {
  'before-choice': 'Before any choice',
  'after-reject': 'After clicking Reject',
  'after-reload': 'After reloading the page',
};

const LABELS_NO_CLICK = {
  'before-choice': 'On first load',
  'after-reject': 'A few seconds later (no Reject was clicked)',
  'after-reload': 'After reloading the page (no choice was made)',
};

export function formatReport(result) {
  const lines = [];
  lines.push(`Consent check: ${result.url}`);
  lines.push('');

  if (result.reject?.clicked) lines.push(`Reject button: clicked via ${result.reject.method}`);
  else lines.push('Reject button: not found (no banner, or one this tool does not recognize)');
  lines.push('');

  // Without a Reject click, the later phases are just more time on the page
  // and a plain reload, so label them that way instead of implying a choice.
  const labels = result.reject?.clicked ? LABELS : LABELS_NO_CLICK;
  for (const [phase, trackers] of Object.entries(result.phases)) {
    lines.push(`${labels[phase]}:`);
    if (!trackers.length) lines.push('  (no known trackers)');
    for (const t of trackers) {
      let note = '';
      if (t.category === 'tag-manager') note = '  [loader only, not counted]';
      else if (t.consentModeDenied) note = '  [Consent Mode cookieless ping, not counted]';
      lines.push(`  - ${t.name} (${t.category}), ${t.requests} request${t.requests === 1 ? '' : 's'}${note}`);
    }
    lines.push('');
  }

  lines.push('Tracking cookies at the end:');
  if (!result.trackingCookies.length) lines.push('  (none)');
  for (const c of result.trackingCookies) lines.push(`  - ${c.name} on ${c.domain} (${c.tracker})`);
  lines.push('');

  const verdictText = {
    pass: 'PASS: no trackers fired and no tracking cookies were set after Reject.',
    fail: `FAIL: still tracking after Reject: ${[
      ...new Set([...result.violatingTrackers, ...result.trackingCookies.map((c) => c.tracker)]),
    ].join(', ')}`,
    'no-reject-button': 'UNKNOWN: could not find a Reject button to click.',
  };
  lines.push(verdictText[result.verdict]);
  return lines.join('\n');
}
