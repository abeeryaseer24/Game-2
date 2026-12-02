/** The world as seen from Washington: real countries, fictional leaders. */
import type { NationProfile, NationSeed } from '../../engine/pack';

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

const PROFILES: Record<string, NationProfile> = {
  ca: { power: 35, nuclear: false, trade: 760, government: 'Parliamentary democracy', interests: 'Tariff-free access to the American market; a say on Arctic shipping.', leverage: 'Supplies most of your imported oil, potash and electricity. Three-quarters of its exports go to you.' },
  mx: { power: 40, nuclear: false, trade: 840, government: 'Federal republic', interests: 'Trade without tariffs; no deportation flights or troops on its soil.', leverage: 'Your largest trading partner and the gatekeeper on migration and fentanyl routes.' },
  uk: { power: 60, nuclear: true, trade: 300, government: 'Parliamentary democracy', interests: 'A seat at the table on every war and a trade deal it can sell at home.', leverage: 'Shares intelligence, carriers and a nuclear deterrent; follows your lead, mostly.' },
  fr: { power: 60, nuclear: true, trade: 120, government: 'Presidential republic', interests: 'European strategic autonomy and a nuclear voice in NATO.', leverage: 'A nuclear power and a Security Council veto; will say no in public when it suits.' },
  de: { power: 45, nuclear: false, trade: 240, government: 'Parliamentary democracy', interests: 'Cheap energy, open export markets and no trade war with China.', leverage: 'Europe\'s paymaster; its car exports are your tariff target and its vote decides EU policy.' },
  jp: { power: 55, nuclear: false, trade: 230, government: 'Parliamentary democracy', interests: 'A firm American guarantee against China and North Korea.', leverage: 'Hosts fifty thousand of your troops; its investment builds your factories.' },
  kr: { power: 55, nuclear: false, trade: 200, government: 'Presidential republic', interests: 'Protection from the North and a free hand to trade with the South China Sea.', leverage: 'Chips, ships and batteries; hosts your forces on the most dangerous border on earth.' },
  in: { power: 65, nuclear: true, trade: 190, government: 'Parliamentary democracy', interests: 'Technology, arms and respect without taking sides against Russia.', leverage: 'The counterweight to China you need, and a buyer of Russian oil you dislike.' },
  il: { power: 60, nuclear: true, trade: 50, government: 'Parliamentary democracy', interests: 'Weapons, a veto shield at the UN and a free hand in Gaza and Lebanon.', leverage: 'Your closest partner in the region, and a war that can drag you in.' },
  sa: { power: 45, nuclear: false, trade: 40, government: 'Absolute monarchy', interests: 'Security guarantees, arms and no lectures about human rights.', leverage: 'Sets the world oil price; can cut output the month before your election.' },
  ua: { power: 55, nuclear: false, trade: 5, government: 'Presidential republic', interests: 'Weapons, money and NATO membership while the war with Russia goes on.', leverage: 'Its war ties down Russia\'s army; abandon it and every ally takes note.' },
  br: { power: 35, nuclear: false, trade: 120, government: 'Federal republic', interests: 'Respect for its sovereignty over the Amazon and a seat among the great powers.', leverage: 'Food and iron ore for the world; leans toward China in trade, toward you in culture.' },
  tr: { power: 55, nuclear: false, trade: 35, government: 'Presidential republic', interests: 'A free hand against the Kurds, F-35s and a role as broker between East and West.', leverage: 'Controls the Bosporus and NATO\'s southern flank; buys Russian missiles anyway.' },
  tw: { power: 40, nuclear: false, trade: 160, government: 'Presidential democracy', interests: 'An American commitment strong enough to deter an invasion.', leverage: 'Makes the advanced chips the world runs on. A war over it would end globalisation.' },
  cn: { power: 85, nuclear: true, trade: 580, government: 'One-party state', interests: 'Taiwan, the South China Sea, and an end to American technology controls.', leverage: 'Your second-largest trading partner, your rival in every ocean, and the holder of a trillion dollars of your debt.' },
  ru: { power: 80, nuclear: true, trade: 4, government: 'Authoritarian state', interests: 'Ukraine, sanctions relief and a sphere of influence nobody contests.', leverage: 'The largest nuclear arsenal on earth, and a habit of threatening to use it.' },
  ir: { power: 45, nuclear: false, trade: 0, government: 'Theocracy', interests: 'Survival of the regime, sanctions relief and a path to the bomb it denies seeking.', leverage: 'Proxies across the region and the Strait of Hormuz, where a fifth of the world\'s oil passes.' },
  kp: { power: 40, nuclear: true, trade: 0, government: 'Hereditary dictatorship', interests: 'Recognition as a nuclear state and the money that comes with it.', leverage: 'Nuclear missiles that can reach your cities, and artillery aimed at Seoul.' },
};

export const US_NATIONS: NationSeed[] = ROWS.map(([id, name, stance, tension, leader, title, traits, successors]) => ({
  id,
  name,
  stance,
  tension,
  successors,
  profile: PROFILES[id],
  leader: { id: `${id}-leader`, name: leader, kind: 'foreignLeader', title, post: title, partyId: null, traits, ideology: 0 },
}));
