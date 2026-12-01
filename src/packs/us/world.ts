/** The world as seen from Washington: real countries, fictional leaders. */
import type { NationSeed } from '../../engine/pack';

type Row = [id: string, name: string, stance: NationSeed['stance'], tension: number, leader: string, title: string, traits: Record<string, number>, successors: string[]];

const ROWS: Row[] = [
  ['ca', 'Canada', 'ally', 12, 'Hélène Marchand', 'Prime Minister of Canada', { vanity: 0.4, pragmatism: 0.8, hawkishness: 0.3 }, ['Gordon Ashdown-Reyes', 'Claire Beaulieu']],
  ['mx', 'Mexico', 'partner', 22, 'Ximena Robles Aranda', 'President of Mexico', { vanity: 0.5, pragmatism: 0.75, hawkishness: 0.3 }, ['Emilio Cárdenas Vela']],
  ['uk', 'United Kingdom', 'ally', 10, 'Alistair Penhaligon', 'Prime Minister of the United Kingdom', { vanity: 0.6, pragmatism: 0.7, hawkishness: 0.5 }, ['Fiona Achterlonie', 'Rhys Mabey']],
  ['fr', 'France', 'ally', 15, 'Bastien Lacroix-Morel', 'President of France', { vanity: 0.85, pragmatism: 0.6, hawkishness: 0.5 }, ['Margaux Delvaux']],
  ['de', 'Germany', 'ally', 14, 'Konrad Vellmer', 'Chancellor of Germany', { vanity: 0.3, pragmatism: 0.85, hawkishness: 0.35 }, ['Annelie Brandauer']],
  ['jp', 'Japan', 'ally', 12, 'Haruto Kisaragi', 'Prime Minister of Japan', { vanity: 0.35, pragmatism: 0.8, hawkishness: 0.5 }, ['Emiko Tachibana']],
  ['kr', 'South Korea', 'ally', 15, 'Seo Ji-han', 'President of South Korea', { vanity: 0.5, pragmatism: 0.7, hawkishness: 0.55 }, ['Kang Min-seo']],
  ['in', 'India', 'partner', 20, 'Aravind Sethuraman', 'Prime Minister of India', { vanity: 0.8, pragmatism: 0.85, hawkishness: 0.6 }, ['Meera Kulkarni']],
  ['il', 'Israel', 'ally', 18, 'Avner Kessel', 'Prime Minister of Israel', { vanity: 0.7, pragmatism: 0.6, hawkishness: 0.85 }, ['Dalia Rosenthal-Amir']],
  ['sa', 'Saudi Arabia', 'partner', 25, 'Tariq al-Hamdan', 'Crown Prince of Saudi Arabia', { vanity: 0.85, pragmatism: 0.8, hawkishness: 0.6 }, ['Nayef al-Hamdan']],
  ['ua', 'Ukraine', 'partner', 20, 'Ostap Hrytsenko', 'President of Ukraine', { vanity: 0.5, pragmatism: 0.6, hawkishness: 0.7 }, ['Larysa Bondarchuk']],
  ['br', 'Brazil', 'neutral', 30, 'Joaquim Barreto Lins', 'President of Brazil', { vanity: 0.7, pragmatism: 0.65, hawkishness: 0.3 }, ['Renata Coutinho']],
  ['tr', 'Turkey', 'neutral', 35, 'Kemal Aydınoğlu', 'President of Turkey', { vanity: 0.85, pragmatism: 0.7, hawkishness: 0.65 }, ['Selin Karaman']],
  ['tw', 'Taiwan', 'partner', 25, 'Lin Pei-wen', 'President of Taiwan', { vanity: 0.3, pragmatism: 0.8, hawkishness: 0.45 }, ['Chen Wei-ting']],
  ['cn', 'China', 'rival', 52, 'Wei Zhaoming', 'General Secretary and President of China', { vanity: 0.8, pragmatism: 0.75, hawkishness: 0.7 }, ['Gao Jianrong']],
  ['ru', 'Russia', 'adversary', 68, 'Arkady Voronin', 'President of Russia', { vanity: 0.85, pragmatism: 0.5, hawkishness: 0.9 }, ['Dmitri Sokolovsky']],
  ['ir', 'Iran', 'adversary', 66, 'Hossein Mirbagheri', 'Supreme Leader of Iran', { vanity: 0.6, pragmatism: 0.4, hawkishness: 0.85 }, ['Reza Tabatabaei-Nouri']],
  ['kp', 'North Korea', 'adversary', 70, 'Ri Song-chol', 'Chairman of North Korea', { vanity: 0.95, pragmatism: 0.3, hawkishness: 0.9 }, ['Ri Yong-ae']],
];

export const US_NATIONS: NationSeed[] = ROWS.map(([id, name, stance, tension, leader, title, traits, successors]) => ({
  id,
  name,
  stance,
  tension,
  successors,
  leader: { id: `${id}-leader`, name: leader, kind: 'foreignLeader', title, post: title, partyId: null, traits, ideology: 0 },
}));
