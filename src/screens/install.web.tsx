import { useEffect, useState } from 'react';
import { ask } from '@/components/ask';
import { Row, Section } from '@/components/layout';
import { config } from '@/league/config';

type InstallEvent = Event & { prompt: () => Promise<{ outcome: string }> };

// Chrome and Edge offer this once, soon after the page loads and before anyone opens Settings.
let offer: InstallEvent | null = null;
const listeners = new Set<() => void>();
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  offer = e as InstallEvent;
  listeners.forEach((run) => run());
});

const installed = () => window.matchMedia('(display-mode: standalone)').matches || 'standalone' in navigator && !!navigator.standalone;
// iPads say they are Macs, but only they have a touch screen.
const apple = () => /iPhone|iPad/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

export function InstallSection() {
  const [ready, setReady] = useState(!!offer);
  useEffect(() => {
    const update = () => setReady(!!offer);
    listeners.add(update);
    return () => void listeners.delete(update);
  }, []);
  if (installed() || (!ready && !apple())) return null;
  const install = () => {
    if (!offer)
      return ask('Add it to your home screen', `Tap the Share button in Safari, then Add to Home Screen. The app there starts empty, so ${config.enabled ? 'sign in there' : 'save a backup file here and restore it there'} to bring your habits along.`);
    void offer.prompt().then(() => {
      offer = null;
      setReady(false);
    });
  };
  return (
    <Section title="Get the app">
      <Row title="Add to your home screen" detail="Opens like an app and works offline" onPress={install} />
    </Section>
  );
}
