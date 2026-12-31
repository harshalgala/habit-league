import { useEffect } from 'react';
import type { Settings } from '@/domain/types';

/** Scroll bars and time fields follow `color-scheme`, and phones colour the bar around the page. */
export function useWindowTheme(chosen: Settings['theme'], background: string) {
  useEffect(() => {
    const { documentElement } = document;
    if (chosen === 'system') delete documentElement.dataset.theme;
    else documentElement.dataset.theme = chosen;
    documentElement.style.colorScheme = chosen === 'system' ? '' : chosen;
    for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) meta.content = background;
  }, [chosen, background]);
}
