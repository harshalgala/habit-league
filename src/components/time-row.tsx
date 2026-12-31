import DateTimePicker from '@expo/ui/community/datetime-picker';
import { useState } from 'react';
import { formatTime } from '@/domain/dates';
import { useColors, useMode } from '@/theme';
import { Row } from './layout';

const toDate = (time: string) => {
  const [h, m] = time.split(':').map(Number);
  return new Date(2024, 0, 1, h, m);
};
const toTime = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

/** Android opens its clock dialog; iOS shows the compact picker in the row. */
export function TimeRow({ title, time, onChange }: { title: string; time: string; onChange: (time: string) => void }) {
  const colors = useColors();
  const mode = useMode();
  const [open, setOpen] = useState(false);
  const picker = (
    <DateTimePicker
      mode="time"
      value={toDate(time)}
      // Android's dialog puts dark digits on the accent, so there it keeps its own colours.
      accentColor={process.env.EXPO_OS === 'ios' ? colors.accent : undefined}
      themeVariant={mode}
      display={process.env.EXPO_OS === 'ios' ? 'compact' : 'clock'}
      presentation={process.env.EXPO_OS === 'ios' ? 'inline' : 'dialog'}
      onValueChange={(_, date) => {
        setOpen(false);
        onChange(toTime(date));
      }}
      onDismiss={() => setOpen(false)}
    />
  );
  if (process.env.EXPO_OS === 'ios') return <Row title={title} right={picker} />;
  return (
    <>
      <Row title={title} value={formatTime(time)} onPress={() => setOpen(true)} />
      {open ? picker : null}
    </>
  );
}
