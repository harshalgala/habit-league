import { View } from 'react-native';
import { useColors } from '@/theme';
import type { GLYPHS } from './glyphs';
import { Glyph, type GlyphNames } from './glyph';

const pair = (ios: GlyphNames['ios'], android: keyof typeof GLYPHS): GlyphNames => ({ ios, android, web: android });

/** The icons people can pick for a habit, with the words a screen reader says. */
export const HABIT_ICONS = {
  star: { label: 'Star', name: pair('star.fill', 'star') },
  walk: { label: 'Walking', name: pair('figure.walk', 'directions_walk') },
  run: { label: 'Running', name: pair('figure.run', 'directions_run') },
  bike: { label: 'Cycling', name: pair('bicycle', 'directions_bike') },
  fitness: { label: 'Weights', name: pair('dumbbell.fill', 'fitness_center') },
  mind: { label: 'Meditation', name: pair('figure.mind.and.body', 'self_improvement') },
  water: { label: 'Water', name: pair('drop.fill', 'water_drop') },
  food: { label: 'Food', name: pair('fork.knife', 'restaurant') },
  plant: { label: 'Leaf', name: pair('leaf.fill', 'eco') },
  pill: { label: 'Medicine', name: pair('pills.fill', 'medication') },
  heart: { label: 'Heart', name: pair('heart.fill', 'favorite') },
  sleep: { label: 'Sleep', name: pair('bed.double.fill', 'bedtime') },
  book: { label: 'Book', name: pair('book.fill', 'menu_book') },
  study: { label: 'Study', name: pair('graduationcap.fill', 'school') },
  language: { label: 'Language', name: pair('character.bubble.fill', 'translate') },
  write: { label: 'Writing', name: pair('square.and.pencil', 'edit_note') },
  code: { label: 'Code', name: pair('chevron.left.forwardslash.chevron.right', 'code') },
  music: { label: 'Music', name: pair('music.note', 'music_note') },
  art: { label: 'Art', name: pair('paintbrush.fill', 'brush') },
  home: { label: 'Home', name: pair('house.fill', 'home') },
  money: { label: 'Savings', name: pair('banknote.fill', 'savings') },
  phone: { label: 'Calls', name: pair('phone.fill', 'call') },
  screen: { label: 'Less phone', name: pair('iphone.slash', 'mobile_off') },
  pet: { label: 'Pet', name: pair('pawprint.fill', 'pets') },
} as const;

const UI = {
  add: pair('plus', 'add'),
  back: pair('chevron.left', 'chevron_left'),
  forward: pair('chevron.right', 'chevron_right'),
  check: pair('checkmark', 'check'),
  dash: pair('minus', 'remove'),
  moon: pair('moon.fill', 'dark_mode'),
  settings: pair('gearshape.fill', 'settings'),
  idea: pair('lightbulb.fill', 'lightbulb'),
  addPerson: pair('person.badge.plus', 'person_add'),
  people: pair('person.3.fill', 'groups'),
  today: pair('checkmark.circle.fill', 'check_circle'),
  progress: pair('chart.bar.fill', 'bar_chart'),
  trophy: pair('trophy.fill', 'trophy'),
  cheer: pair('hand.thumbsup', 'thumb_up'),
  cheered: pair('hand.thumbsup.fill', 'thumb_up'),
  share: pair('square.and.arrow.up', 'share'),
  close: pair('xmark', 'close'),
  bell: pair('bell.fill', 'notifications'),
  more: pair('ellipsis', 'more_vert'),
} as const;

export type IconName = keyof typeof HABIT_ICONS | keyof typeof UI;

/** Decorative: the control around it carries the label. */
export function Icon({ name, size = 24, color }: { name: string; size?: number; color?: string }) {
  const colors = useColors();
  const source = name in UI ? UI[name as keyof typeof UI] : (HABIT_ICONS[name as keyof typeof HABIT_ICONS] ?? HABIT_ICONS.star).name;
  return (
    <View accessible={false} aria-hidden style={{ width: size, height: size }}>
      <Glyph name={source} size={size} color={color ?? colors.text} />
    </View>
  );
}
