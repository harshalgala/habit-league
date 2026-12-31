/** Kept beside the habits. The page allows no scripts but its own, see scripts/web.mjs. */
export const session = {
  getItem: (key: string) => {
    try {
      return window.localStorage.getItem(`habit-league:${key}`);
    } catch {
      return null;
    }
  },
  setItem: (key: string, value: string) => {
    try {
      window.localStorage.setItem(`habit-league:${key}`, value);
    } catch {
      // Storage is blocked or full: signed in until the page closes.
    }
  },
  removeItem: (key: string) => {
    try {
      window.localStorage.removeItem(`habit-league:${key}`);
    } catch {}
  },
};
