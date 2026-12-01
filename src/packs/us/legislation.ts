/** US bills and executive orders, from both sides and the middle. */
import type { BillDef, OrderDef } from '../../engine/pack';

export const US_BILLS: BillDef[] = [
  // Right-leaning
  { id: 'tax-cut', title: 'Tax Relief and Growth Act', summary: 'Cuts income and corporate tax rates across the board.', ideology: 0.6, significance: 4, issues: { economy: 0.15 }, blocs: { suburbanWomen: -0.5, union: -0.5 },
    effects: [{ policy: { label: 'Tax Relief and Growth Act', growth: 0.4, inflation: 0.15, deficit: 280, lagDays: 120, durationDays: 1460 } }, { stat: 'approval', delta: 1 }, { group: 'grp-business', relation: 0.2 }, { group: 'grp-labor', relation: -0.1 }] },
  { id: 'border', title: 'Secure Borders Act', summary: 'Funds a border wall, more agents and faster deportations.', ideology: 0.7, significance: 3, issues: { immigration: 0.25 }, blocs: { rural: 1.5, latino: -1 },
    effects: [{ stat: 'stability', delta: 2 }, { stat: 'treasury', delta: -30 }, { group: 'grp-police', relation: 0.15 }, { group: 'grp-liberties', relation: -0.2 }] },
  { id: 'energy', title: 'American Energy Independence Act', summary: 'Opens federal land to drilling and fast-tracks pipelines.', ideology: 0.6, significance: 3, issues: { prices: 0.12, climate: -0.15 }, blocs: { rural: 1, young: -1.5 },
    effects: [{ policy: { label: 'Energy Independence Act', growth: 0.2, inflation: -0.1, deficit: -20, lagDays: 180, durationDays: 1460 } }, { group: 'grp-climate', relation: -0.25 }, { memory: 'favour', who: 'ty-kroft', about: '$player' }] },
  { id: 'school-choice', title: 'Freedom to Learn Act', summary: 'Federal vouchers for private and charter schools.', ideology: 0.5, significance: 2, blocs: { evangelical: 1.5, latino: 0.5 },
    effects: [{ group: 'grp-faith', relation: 0.15 }, { group: 'grp-teachers', relation: -0.25 }] },
  { id: 'deregulation', title: 'Regulatory Relief Act', summary: 'Repeals two regulations for every new one.', ideology: 0.5, significance: 2, issues: { economy: 0.08 },
    effects: [{ policy: { label: 'Regulatory Relief Act', growth: 0.15, inflation: 0, deficit: 0, lagDays: 180, durationDays: 1460 } }, { group: 'grp-business', relation: 0.15 }] },
  { id: 'balanced-budget', title: 'Balanced Budget and Spending Cuts Act', summary: 'Caps spending and cuts federal programmes.', ideology: 0.45, significance: 3, issues: { economy: 0.05 }, blocs: { seniors: -1.5, union: -1 },
    effects: [{ policy: { label: 'Spending cuts', growth: -0.2, inflation: -0.1, deficit: -220, lagDays: 90, durationDays: 1460 } }, { stat: 'approval', delta: -1 }, { group: 'grp-retirees', relation: -0.1 }] },
  { id: 'tariffs', title: 'Fair Trade and Tariff Act', summary: 'Sweeping tariffs on imported goods.', ideology: 0.35, significance: 3, issues: { prices: -0.2, economy: 0.05 }, blocs: { union: 1.5, rural: -0.5 },
    effects: [{ policy: { label: 'Tariffs', growth: -0.15, inflation: 0.4, deficit: -60, lagDays: 60, durationDays: 1460 } }, { stat: 'approval', delta: 0.5 }, { group: 'grp-farm', relation: -0.15 }, { group: 'grp-labor', relation: 0.1 }] },

  // Left-leaning
  { id: 'healthcare', title: 'Health Security Act', summary: 'A public health insurance option open to every American.', ideology: -0.6, significance: 5, issues: { healthcare: 0.3 }, blocs: { seniors: 1, black: 1, latino: 1 },
    effects: [{ policy: { label: 'Health Security Act', growth: 0.05, inflation: 0, deficit: 160, lagDays: 365, durationDays: 3650 } }, { stat: 'approval', delta: 2 }, { group: 'grp-retirees', relation: 0.2 }, { group: 'grp-business', relation: -0.15 }] },
  { id: 'minimum-wage', title: 'Raise the Wage Act', summary: 'A federal minimum wage of seventeen dollars.', ideology: -0.5, significance: 3, issues: { economy: 0.08 }, blocs: { union: 2, young: 1, latino: 1 },
    effects: [{ policy: { label: 'Minimum wage rise', growth: -0.05, inflation: 0.15, deficit: 0, lagDays: 180, durationDays: 1460 } }, { stat: 'approval', delta: 1 }, { group: 'grp-labor', relation: 0.25 }, { group: 'grp-business', relation: -0.2 }] },
  { id: 'climate', title: 'Clean Energy Future Act', summary: 'Tax credits and mandates to decarbonise power by 2040.', ideology: -0.7, significance: 4, issues: { climate: 0.25, prices: -0.05 }, blocs: { young: 2, rural: -1.5 },
    effects: [{ policy: { label: 'Clean Energy Future Act', growth: 0.1, inflation: 0.05, deficit: 110, lagDays: 365, durationDays: 3650 } }, { group: 'grp-climate', relation: 0.3 }, { memory: 'insulted', who: 'ty-kroft', about: '$player' }] },
  { id: 'gun-safety', title: 'Safer Communities Act', summary: 'Universal background checks and a ban on assault weapons.', ideology: -0.6, significance: 3, issues: { crime: 0.15 }, blocs: { suburbanWomen: 1.5, black: 1, rural: -2 },
    effects: [{ stat: 'stability', delta: 1 }, { group: 'grp-guns', relation: -0.35 }, { group: 'grp-police', relation: 0.05 }] },
  { id: 'voting-rights', title: 'Freedom to Vote Act', summary: 'National standards for early voting and voter registration.', ideology: -0.5, significance: 3, issues: { democracy: 0.2 }, blocs: { black: 2, young: 0.5 },
    effects: [{ group: 'grp-liberties', relation: 0.25 }, { base: 'street', delta: 3 }] },
  { id: 'child-credit', title: 'Child Tax Credit Act', summary: 'A monthly payment to every family with children.', ideology: -0.4, significance: 3, issues: { prices: 0.15 }, blocs: { suburbanWomen: 1.5, latino: 1 },
    effects: [{ policy: { label: 'Child Tax Credit', growth: 0.1, inflation: 0.05, deficit: 110, lagDays: 60, durationDays: 1460 } }, { stat: 'approval', delta: 1.5 }] },
  { id: 'housing', title: 'Homes for All Act', summary: 'Federal money to build three million homes.', ideology: -0.3, significance: 2, issues: { prices: 0.12 }, blocs: { young: 2 },
    effects: [{ policy: { label: 'Homes for All Act', growth: 0.1, inflation: -0.05, deficit: 60, lagDays: 365, durationDays: 2190 } }, { stat: 'approval', delta: 0.5 }] },

  // The middle
  { id: 'infrastructure', title: 'Rebuild America Act', summary: 'Roads, bridges, broadband and the power grid.', ideology: 0, significance: 4, issues: { economy: 0.15 }, blocs: { union: 1.5, rural: 0.5 },
    effects: [{ policy: { label: 'Rebuild America Act', growth: 0.3, inflation: 0.1, deficit: 130, lagDays: 240, durationDays: 2920 } }, { stat: 'approval', delta: 1 }, { group: 'grp-labor', relation: 0.1 }] },
  { id: 'chips', title: 'American Semiconductor Act', summary: 'Subsidies to build chip factories at home.', ideology: 0.1, significance: 3, issues: { economy: 0.1 }, blocs: { union: 1 },
    effects: [{ policy: { label: 'Semiconductor Act', growth: 0.15, inflation: 0, deficit: 50, lagDays: 365, durationDays: 2920 } }, { memory: 'favour', who: 'ty-tan', about: '$player' }] },
  { id: 'ai-safety', title: 'Artificial Intelligence Safety Act', summary: 'Licensing and testing for the most powerful AI systems.', ideology: -0.1, significance: 3,
    effects: [{ memory: 'favour', who: 'ty-rourke', about: '$player' }, { memory: 'insulted', who: 'ty-varn', about: '$player' }, { group: 'pac-rourke', relation: 0.2 }] },
  { id: 'veterans', title: 'Honoring Our Veterans Act', summary: 'Healthcare for veterans exposed to burn pits.', ideology: 0.05, significance: 2, issues: { foreign: 0.08, healthcare: 0.05 }, blocs: { seniors: 0.5, rural: 0.5 },
    effects: [{ stat: 'approval', delta: 0.8 }, { stat: 'treasury', delta: -15 }] },
  { id: 'crypto', title: 'Digital Asset Clarity Act', summary: 'Rules of the road for crypto, written with the industry.', ideology: 0.25, significance: 2,
    effects: [{ memory: 'favour', who: 'ty-calloway', about: '$player' }, { group: 'pac-calloway', relation: 0.25 }] },
  { id: 'social-media', title: 'Kids Online Safety Act', summary: 'Duties on platforms to protect children.', ideology: -0.05, significance: 2,
    effects: [{ stat: 'approval', delta: 0.7 }, { memory: 'insulted', who: 'ty-reiss', about: '$player' }] },
];

export const US_ORDERS: OrderDef[] = [
  { id: 'eo-border', title: 'National emergency at the southern border', summary: 'Moves military money to border enforcement.', ideology: 0.7, significance: 1, issues: { immigration: 0.12 }, blocs: { rural: 1, latino: -1 },
    effects: [{ stat: 'stability', delta: 1 }, { group: 'grp-liberties', relation: -0.15 }, { stat: 'leadershipSecurity', delta: 2 }] },
  { id: 'eo-student-debt', title: 'Student debt relief', summary: 'Cancels up to twenty thousand dollars of federal student debt.', ideology: -0.6, significance: 2, issues: { prices: 0.05 }, blocs: { young: 3, union: -0.5 },
    effects: [{ stat: 'approval', delta: 1.5 }, { stat: 'treasury', delta: -40 }, { group: 'grp-teachers', relation: 0.1 }] },
  { id: 'eo-tariffs', title: 'Emergency tariffs', summary: 'Tariffs by decree under emergency trade powers.', ideology: 0.4, significance: 1, issues: { prices: -0.12 }, blocs: { union: 1 },
    effects: [{ policy: { label: 'Emergency tariffs', growth: -0.1, inflation: 0.3, deficit: -40, lagDays: 30, durationDays: 730 } }] },
  { id: 'eo-climate', title: 'Climate emergency order', summary: 'Halts new drilling leases on federal land.', ideology: -0.6, significance: 1, issues: { climate: 0.12, prices: -0.08 }, blocs: { young: 1.5, rural: -1 },
    effects: [{ group: 'grp-climate', relation: 0.2 }, { memory: 'insulted', who: 'ty-kroft', about: '$player' }] },
  { id: 'eo-civil-service', title: 'Reclassify the civil service', summary: 'Makes tens of thousands of officials fireable at will.', ideology: 0.6, significance: 2, issues: { democracy: -0.15 }, blocs: { union: -1 },
    effects: [{ stat: 'leadershipSecurity', delta: 3 }, { base: 'elites', delta: -5 }, { stat: 'stability', delta: -1 }] },
  { id: 'eo-ai', title: 'Executive order on artificial intelligence', summary: 'Safety testing for frontier AI models.', ideology: -0.1, significance: 1,
    effects: [{ memory: 'favour', who: 'ty-rourke', about: '$player' }] },
  { id: 'eo-police', title: 'Federal policing standards', summary: 'Bans chokeholds and no-knock warrants for federal agents.', ideology: -0.4, significance: 1, issues: { crime: -0.05 }, blocs: { black: 1.5, young: 0.5 },
    effects: [{ group: 'grp-liberties', relation: 0.15 }, { group: 'grp-police', relation: -0.15 }] },
  { id: 'eo-drill', title: 'Unleash American energy', summary: 'Reopens federal land and waters to drilling.', ideology: 0.5, significance: 1, issues: { prices: 0.08, climate: -0.1 }, blocs: { rural: 1, young: -1 },
    effects: [{ memory: 'favour', who: 'ty-kroft', about: '$player' }, { group: 'grp-climate', relation: -0.2 }] },
];

export const SPORTS_BETTING: BillDef = {
  id: 'sports-betting', title: 'Sports Wagering Integrity Act', summary: 'Legalises and taxes sports betting nationwide.', ideology: 0.15, significance: 2,
  effects: [{ budget: 'otherRevenue', delta: 12 }, { memory: 'favour', who: 'ty-hollister', about: '$player' }, { group: 'grp-faith', relation: -0.1 }],
};
