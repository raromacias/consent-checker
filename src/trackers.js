// Known tracker endpoints. A request matches when its hostname equals or ends
// with `host` and, if given, its path matches `path`.
// category: analytics | advertising | session-replay | tag-manager
// "tag-manager" loads other tags but does not track on its own, so it is
// reported for context and never counted as a violation.
export const TRACKERS = [
  { name: 'Google Analytics', category: 'analytics', host: 'google-analytics.com' },
  { name: 'Google Analytics', category: 'analytics', host: 'analytics.google.com' },
  { name: 'Google Tag Manager', category: 'tag-manager', host: 'googletagmanager.com' },
  { name: 'Google Ads', category: 'advertising', host: 'googleadservices.com' },
  { name: 'Google Ads', category: 'advertising', host: 'google.com', path: /^\/(pagead|ccm)\// },
  { name: 'DoubleClick', category: 'advertising', host: 'doubleclick.net' },
  { name: 'Meta Pixel', category: 'advertising', host: 'connect.facebook.net' },
  { name: 'Meta Pixel', category: 'advertising', host: 'facebook.com', path: /^\/tr\/?/ },
  { name: 'Microsoft Ads (UET)', category: 'advertising', host: 'bat.bing.com' },
  { name: 'Microsoft Clarity', category: 'session-replay', host: 'clarity.ms' },
  { name: 'TikTok Pixel', category: 'advertising', host: 'analytics.tiktok.com' },
  { name: 'LinkedIn Insight', category: 'advertising', host: 'px.ads.linkedin.com' },
  { name: 'LinkedIn Insight', category: 'advertising', host: 'snap.licdn.com' },
  { name: 'Pinterest Tag', category: 'advertising', host: 'ct.pinterest.com' },
  { name: 'Pinterest Tag', category: 'advertising', host: 's.pinimg.com', path: /^\/ct\// },
  { name: 'Reddit Pixel', category: 'advertising', host: 'alb.reddit.com' },
  { name: 'Reddit Pixel', category: 'advertising', host: 'redditstatic.com', path: /^\/ads\// },
  { name: 'X (Twitter) Pixel', category: 'advertising', host: 'analytics.twitter.com' },
  { name: 'X (Twitter) Pixel', category: 'advertising', host: 'static.ads-twitter.com' },
  { name: 'Snap Pixel', category: 'advertising', host: 'tr.snapchat.com' },
  { name: 'Snap Pixel', category: 'advertising', host: 'sc-static.net' },
  { name: 'Criteo', category: 'advertising', host: 'criteo.com' },
  { name: 'Criteo', category: 'advertising', host: 'criteo.net' },
  { name: 'The Trade Desk', category: 'advertising', host: 'adsrvr.org' },
  { name: 'Amazon Ads', category: 'advertising', host: 'amazon-adsystem.com' },
  { name: 'Taboola', category: 'advertising', host: 'taboola.com' },
  { name: 'Outbrain', category: 'advertising', host: 'outbrain.com' },
  { name: 'Quantcast', category: 'advertising', host: 'quantserve.com' },
  { name: 'Comscore', category: 'analytics', host: 'scorecardresearch.com' },
  { name: 'Hotjar', category: 'session-replay', host: 'hotjar.com' },
  { name: 'Hotjar', category: 'session-replay', host: 'hotjar.io' },
  { name: 'FullStory', category: 'session-replay', host: 'fullstory.com' },
  { name: 'Segment', category: 'analytics', host: 'segment.com' },
  { name: 'Segment', category: 'analytics', host: 'segment.io' },
  { name: 'Mixpanel', category: 'analytics', host: 'mixpanel.com' },
  { name: 'Amplitude', category: 'analytics', host: 'amplitude.com' },
  { name: 'Heap', category: 'analytics', host: 'heapanalytics.com' },
  { name: 'Klaviyo', category: 'analytics', host: 'klaviyo.com' },
  { name: 'Attentive', category: 'advertising', host: 'attn.tv' },
];

// Cookies that trackers commonly set. Matched by exact name or prefix.
export const TRACKING_COOKIES = [
  { name: 'Google Analytics', match: /^(_ga|_ga_.+|_gid|_gat.*)$/ },
  { name: 'Google Ads', match: /^(_gcl_.+|IDE|test_cookie)$/ },
  { name: 'Meta Pixel', match: /^(_fbp|_fbc|fr)$/ },
  { name: 'Microsoft Ads (UET)', match: /^(_uetsid|_uetvid|MUID)$/ },
  { name: 'Microsoft Clarity', match: /^(_clck|_clsk|CLID)$/ },
  { name: 'TikTok Pixel', match: /^(_ttp|_tt_enable_cookie)$/ },
  { name: 'Pinterest Tag', match: /^(_pin_unauth|_pinterest_ct_ua)$/ },
  { name: 'Hotjar', match: /^_hj/ },
  { name: 'LinkedIn Insight', match: /^(li_fat_id|lidc|bcookie|UserMatchHistory)$/ },
  { name: 'Reddit Pixel', match: /^_rdt_uuid$/ },
  { name: 'Klaviyo', match: /^__kla_id$/ },
];

export function classifyRequest(rawUrl) {
  let url;
  try { url = new URL(rawUrl); } catch { return null; }
  const host = url.hostname.toLowerCase();
  const hit = TRACKERS.find(
    (t) => (host === t.host || host.endsWith('.' + t.host)) && (!t.path || t.path.test(url.pathname)),
  );
  if (!hit) return null;

  // Google Consent Mode: with analytics/ads storage denied, Google tags still
  // send cookieless pings carrying gcs=G100. Flag them separately, since they
  // are how Consent Mode is designed to work, not a tag ignoring the choice.
  const gcs = url.searchParams.get('gcs');
  const consentModeDenied = gcs === 'G100';
  return { ...hit, consentModeDenied };
}

export function classifyCookie(name) {
  const hit = TRACKING_COOKIES.find((c) => c.match.test(name));
  return hit ? hit.name : null;
}
