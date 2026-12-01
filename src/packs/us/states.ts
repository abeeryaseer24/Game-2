/**
 * Electoral units of the United States: 50 states, DC, and the Maine and
 * Nebraska congressional districts. Electoral votes follow the 2020-census
 * apportionment (2024–2028 elections, 538 total). Lean is an approximate
 * partisan lean in points (positive = Republican), turnout is approximate
 * votes cast in millions, and both are verified in the content pass.
 * `close` is the poll-closing hour (Eastern) on election night.
 * Grid x/y place each state on a tile map.
 */
import type { ElectoralUnit } from '../../engine/types';

type Row = [id: string, name: string, ev: number, lean: number, votes: number, close: number, x: number, y: number, classes: (1 | 2 | 3)[]];

const ROWS: Row[] = [
  ['AK', 'Alaska', 3, 8, 0.34, 25, 0, 0, [2, 3]],
  ['ME', 'Maine (statewide)', 2, -2, 0.83, 20, 11, 0, [1, 2]],
  ['VT', 'Vermont', 3, -16, 0.37, 19, 9, 1, [1, 3]],
  ['NH', 'New Hampshire', 4, -1, 0.83, 20, 10, 1, [2, 3]],
  ['WA', 'Washington', 12, -8, 4.0, 23, 1, 2, [1, 3]],
  ['ID', 'Idaho', 4, 19, 0.9, 22, 2, 2, [2, 3]],
  ['MT', 'Montana', 4, 11, 0.6, 22, 3, 2, [1, 2]],
  ['ND', 'North Dakota', 3, 20, 0.37, 21, 4, 2, [1, 3]],
  ['MN', 'Minnesota', 10, -1, 3.3, 21, 5, 2, [1, 2]],
  ['WI', 'Wisconsin', 10, 0, 3.4, 21, 6, 2, [1, 3]],
  ['MI', 'Michigan', 15, 0, 5.7, 21, 8, 2, [1, 2]],
  ['NY', 'New York', 28, -8, 8.3, 21, 9, 2, [1, 3]],
  ['MA', 'Massachusetts', 11, -15, 3.5, 20, 10, 2, [1, 2]],
  ['RI', 'Rhode Island', 4, -8, 0.51, 20, 11, 2, [1, 2]],
  ['OR', 'Oregon', 8, -6, 2.2, 23, 1, 3, [2, 3]],
  ['NV', 'Nevada', 6, 1, 1.5, 22, 2, 3, [1, 3]],
  ['WY', 'Wyoming', 3, 25, 0.27, 21, 3, 3, [1, 2]],
  ['SD', 'South Dakota', 3, 16, 0.43, 21, 4, 3, [2, 3]],
  ['IA', 'Iowa', 6, 6, 1.7, 22, 5, 3, [2, 3]],
  ['IL', 'Illinois', 19, -7, 5.7, 20, 6, 3, [2, 3]],
  ['IN', 'Indiana', 11, 10, 3.0, 19, 7, 3, [1, 3]],
  ['OH', 'Ohio', 17, 6, 5.8, 19.5, 8, 3, [1, 3]],
  ['PA', 'Pennsylvania', 19, 1, 7.0, 20, 9, 3, [1, 3]],
  ['NJ', 'New Jersey', 14, -3, 4.3, 20, 10, 3, [1, 2]],
  ['CT', 'Connecticut', 7, -7, 1.8, 20, 11, 3, [1, 3]],
  ['CA', 'California', 54, -13, 16.0, 23, 1, 4, [1, 3]],
  ['UT', 'Utah', 6, 12, 1.5, 22, 2, 4, [1, 3]],
  ['CO', 'Colorado', 10, -4, 3.2, 21, 3, 4, [2, 3]],
  ['NE', 'Nebraska (statewide)', 2, 13, 0.95, 21, 4, 4, [1, 2]],
  ['MO', 'Missouri', 10, 10, 3.0, 20, 5, 4, [1, 3]],
  ['KY', 'Kentucky', 8, 16, 2.1, 19, 6, 4, [2, 3]],
  ['WV', 'West Virginia', 4, 22, 0.76, 19.5, 7, 4, [1, 2]],
  ['VA', 'Virginia', 13, -2, 4.5, 19, 8, 4, [1, 2]],
  ['MD', 'Maryland', 10, -14, 3.0, 20, 9, 4, [1, 3]],
  ['DE', 'Delaware', 3, -7, 0.51, 20, 10, 4, [1, 2]],
  ['AZ', 'Arizona', 11, 2, 3.4, 21, 2, 5, [1, 3]],
  ['NM', 'New Mexico', 5, -3, 0.9, 21, 3, 5, [1, 2]],
  ['KS', 'Kansas', 6, 10, 1.3, 21, 4, 5, [2, 3]],
  ['AR', 'Arkansas', 6, 16, 1.2, 20.5, 5, 5, [2, 3]],
  ['TN', 'Tennessee', 11, 14, 3.1, 20, 6, 5, [1, 2]],
  ['NC', 'North Carolina', 16, 2, 5.7, 19.5, 7, 5, [2, 3]],
  ['SC', 'South Carolina', 9, 8, 2.5, 19, 8, 5, [2, 3]],
  ['DC', 'District of Columbia', 3, -40, 0.32, 20, 9, 5, []],
  ['OK', 'Oklahoma', 7, 20, 1.6, 20, 4, 6, [2, 3]],
  ['LA', 'Louisiana', 8, 12, 2.0, 21, 5, 6, [2, 3]],
  ['MS', 'Mississippi', 6, 11, 1.2, 20, 6, 6, [1, 2]],
  ['AL', 'Alabama', 9, 15, 2.3, 20, 7, 6, [2, 3]],
  ['GA', 'Georgia', 16, 2, 5.3, 19, 8, 6, [2, 3]],
  ['HI', 'Hawaii', 4, -14, 0.52, 24, 0, 7, [1, 3]],
  ['TX', 'Texas', 40, 6, 11.4, 21, 4, 7, [1, 2]],
  ['FL', 'Florida', 30, 5, 11.0, 20, 9, 7, [1, 3]],
];

/** Congressional districts that award their own electoral vote. */
const DISTRICTS: [id: string, name: string, state: string, lean: number, votes: number][] = [
  ['ME-1', "Maine's 1st District", 'ME', -9, 0.43],
  ['ME-2', "Maine's 2nd District", 'ME', 6, 0.4],
  ['NE-1', "Nebraska's 1st District", 'NE', 9, 0.32],
  ['NE-2', "Nebraska's 2nd District", 'NE', -1, 0.33],
  ['NE-3', "Nebraska's 3rd District", 'NE', 29, 0.3],
];

export const US_UNITS: ElectoralUnit[] = [
  ...ROWS.map(([id, name, ev, lean, votes, close, x, y, classes]) => ({ id, name, state: id, ev, lean, votes, close, x, y, senateClasses: classes })),
  ...DISTRICTS.map(([id, name, state, lean, votes]) => {
    const parent = ROWS.find((r) => r[0] === state)!;
    // Districts carry no popular votes of their own (the statewide unit counts every voter once).
    return { id, name, state, ev: 1, lean, votes: votes * 0, close: parent[5], x: parent[6], y: parent[7], senateClasses: [], districtTurnout: votes };
  }),
];

/** Which Senate class is up in a given November. */
export function senateClassUp(year: number): 1 | 2 | 3 {
  // Class 1: 2024, 2030 · Class 2: 2026, 2032 · Class 3: 2028, 2034
  const r = ((year - 2024) % 6 + 6) % 6;
  return r === 0 ? 1 : r === 2 ? 2 : 3;
}
