export function startWorker() {
  // Ask the browser not to clear the habits when it runs short of space.
  void navigator.storage?.persist?.().catch(() => {});
  if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator)
    void navigator.serviceWorker.register(`${process.env.EXPO_BASE_URL ?? ''}/sw.js`).catch((e) => console.warn('Offline use is off', e));
}
