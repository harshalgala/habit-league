import { MIN_PLANNED } from '@/domain/league-score';

export type Person = { id: string; name: string; color: number };
export type BoardRow = Person & {
  score: number;
  planned: number;
  done: number;
  comeback: number | null;
  streak: number;
  cheered: boolean;
};
export type Ranked = BoardRow & { place: number | null };

/** Equal scores share a place. People with too little planned are listed last, without one. */
export function rank(rows: BoardRow[]): Ranked[] {
  const inPlay = rows.filter((r) => r.planned >= MIN_PLANNED).sort((a, b) => b.score - a.score || b.done - a.done || a.name.localeCompare(b.name));
  const rest = rows.filter((r) => r.planned < MIN_PLANNED).sort((a, b) => a.name.localeCompare(b.name));
  let place = 0;
  return [
    ...inPlay.map((r, i) => {
      if (!i || r.score < inPlay[i - 1].score) place = i + 1;
      return { ...r, place };
    }),
    ...rest.map((r) => ({ ...r, place: null })),
  ];
}
