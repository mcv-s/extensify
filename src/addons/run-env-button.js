export async function runEnvButton(addonId, settingKey) {
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  if (!tab?.id || !tab.url) throw new Error('No active browser tab is available.');

  let pageUrl;
  try { pageUrl = new URL(tab.url); }
  catch { throw new Error('The active tab does not have a supported webpage URL.'); }
  const addonDetailUrl = new URL(chrome.runtime.getURL('addon.html'));
  const isAddonDetailPage = pageUrl.origin === addonDetailUrl.origin && pageUrl.pathname === addonDetailUrl.pathname;
  if (!['http:', 'https:'].includes(pageUrl.protocol) && !isAddonDetailPage) throw new Error('This button can only run on a webpage or the addon detail page.');

  if (!isAddonDetailPage) {
    const originPattern = `${pageUrl.origin}/*`;
    if (!await chrome.permissions.contains({ origins: [originPattern] })) {
      const granted = await chrome.permissions.request({ origins: [originPattern] });
      if (!granted) throw new Error(`Permission to run on ${pageUrl.host} was not granted.`);
    }
  }

  const response = await chrome.runtime.sendMessage({
    type: 'EXTENSIFY_RUN_ENV_BUTTON',
    addonId,
    settingKey,
    tabId: tab.id
  });
  if (response?.error) throw new Error(response.error);
}
