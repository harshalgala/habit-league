import { fromBackup, toBackup, type Snapshot } from '@/domain/backup';
import { useHabits } from './habits';

export async function exportFile() {
  const { habits, logs, settings, today } = useHabits.getState();
  const url = URL.createObjectURL(new Blob([JSON.stringify(toBackup({ habits, logs, settings }, new Date()))], { type: 'application/json' }));
  const link = Object.assign(document.createElement('a'), { href: url, download: `habit-league-${today}.json` });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** null when nothing was picked, 'invalid' when the file isn't one of our backups. */
export const pickFile = () =>
  new Promise<Snapshot | 'invalid' | null>((resolve) => {
    const input = Object.assign(document.createElement('input'), { type: 'file', accept: '.json,application/json' });
    input.addEventListener('cancel', () => resolve(null));
    input.addEventListener('change', async () => {
      const file = input.files?.[0];
      if (!file) return resolve(null);
      try {
        resolve(fromBackup(JSON.parse(await file.text())) ?? 'invalid');
      } catch {
        resolve('invalid');
      }
    });
    input.click();
  });
