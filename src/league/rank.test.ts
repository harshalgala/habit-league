import { expect, it } from 'vitest';
import { rank, type BoardRow } from './rank';

const row = (name: string, score: number, planned = 10): BoardRow => ({ id: name, name, color: 0, score, planned, done: 0, comeback: null, streak: 0, cheered: false });

it('shares places on a tie and leaves light weeks unranked', () => {
  const places = rank([row('Dev', 100, 1), row('Ben', 80), row('Asha', 90), row('Chen', 80), row('Eve', 10)]).map((r) => [r.name, r.place]);
  expect(places).toEqual([['Asha', 1], ['Ben', 2], ['Chen', 2], ['Eve', 4], ['Dev', null]]);
});
