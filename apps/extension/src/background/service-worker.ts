/**
 * Stateless Manifest V3 Service Worker.
 * All session/quota/device state is persisted strictly in chrome.storage.local.
 */

const STORAGE_DEVICE_ID_KEY = 'sellpilot_device_id';

async function configureSidePanelBehavior(): Promise<void> {
  if (chrome.sidePanel?.setPanelBehavior) {
    await chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
  }
}

async function ensureDeviceIdStored(): Promise<void> {
  const existing = await chrome.storage.local.get(STORAGE_DEVICE_ID_KEY);
  const currentId = existing[STORAGE_DEVICE_ID_KEY];
  if (typeof currentId === 'string' && currentId.length >= 16) {
    return;
  }
  const freshDeviceId = `spdev_${crypto.randomUUID().replace(/-/g, '')}`;
  await chrome.storage.local.set({ [STORAGE_DEVICE_ID_KEY]: freshDeviceId });
}

chrome.runtime.onInstalled.addListener(() => {
  void configureSidePanelBehavior();
  void ensureDeviceIdStored();
});

chrome.runtime.onStartup.addListener(() => {
  void configureSidePanelBehavior();
});
