import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { fromBackup, toBackup, type Snapshot } from '@/domain/backup';
import { useHabits } from './habits';

export async function exportFile() {
  const { habits, logs, settings, today } = useHabits.getState();
  const file = new File(Paths.cache, `habit-league-${today}.json`);
  if (file.exists) file.delete();
  file.create();
  file.write(JSON.stringify(toBackup({ habits, logs, settings }, new Date())));
  await Sharing.shareAsync(file.uri, { mimeType: 'application/json', UTI: 'public.json', dialogTitle: 'Save your habits' });
}

/** null when nothing was picked, 'invalid' when the file isn't one of our backups. */
export async function pickFile(): Promise<Snapshot | 'invalid' | null> {
  const picked = await File.pickFileAsync();
  if (picked.canceled) return null;
  try {
    return fromBackup(JSON.parse(await picked.result.text())) ?? 'invalid';
  } catch {
    return 'invalid';
  }
}
