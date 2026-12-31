import { useLocalSearchParams } from 'expo-router';
import { useHabits } from '@/data/habits';
import { BLANK, TEMPLATES } from '@/data/templates';
import { currentSchedule } from '@/domain/periods';
import { HabitForm } from '@/screens/habit-form';

export default function HabitFormRoute() {
  const { id, template } = useLocalSearchParams<{ id?: string; template?: string }>();
  // Read once: the form keeps its own draft until it is saved.
  const habit = useHabits.getState().habits.find((h) => h.id === id);
  if (habit) {
    const { name, icon, sizes, timeOfDay, reminder } = habit;
    return <HabitForm id={habit.id} initial={{ name, icon, sizes, timeOfDay, reminder, schedule: currentSchedule(habit) }} />;
  }
  return <HabitForm initial={TEMPLATES[Number(template)] ?? BLANK} />;
}
