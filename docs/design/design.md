# Political Thriller Game: Design

Working title: **Mandate**, meaning the authority voters give a government to rule ("the people gave us a mandate"). Placeholder; rename freely.
Date: 2026-12-01 · Status: approved by author 2026-12-01

---

## 1. Intent

A deep, serious political-thriller strategy game that runs in the browser and is hosted for free on Vercel. You lead a real country: the **United States**, the **United Kingdom** or **Bangladesh**. You play either the head of government or the opposition leader, surrounded by fictional people.

It borrows mechanics from the mobile game *270* (electoral map, leader phone calls with compliment/insult/ask, a tension globe, an opposition that can remove you) and goes much deeper. Depth comes from **systems that remember**: hidden variables, characters with grudges and secrets, factions, chained consequences, scandals that compound, and fallout that arrives months later. The same event should play out differently in every run because it reads the live state of the world.

The audience is the author and their friends. A public launch may come later. When it does, it will be its own piece of work (onboarding, wider balancing, translation).

## 2. Goals, non-goals, anti-goals

**Goals**
- Three playable countries on three different political systems, all running on one generic engine.
- Ruling or opposition role, chosen at the start and changing during a run as power changes hands.
- Every room is its own page with its own actions, and actions ripple between rooms.
- A limited number of actions per turn forces hard choices.
- A serious thriller tone: real-sounding news, careful diplomatic language, betrayals with motives.
- Long-memory characters: leaders, ministers and MPs remember what you did and act on it later.
- High replayability: a seeded RNG, state-driven content casting, and hidden variables that differ per run.
- Graphics that can be upgraded later (3D rooms, a photoreal-leaning globe) without touching game logic.

**Non-goals (for now)**
- Multiplayer, accounts, cloud saves, monetisation.
- A phone-first layout. The game is desktop-first, playable on tablet; a phone layout comes later.
- A Bangla translation. The text system is built so it can be added.
- Playable countries beyond the three. The engine must allow them, but they aren't built.

**Anti-goals (failure even if it "works")**
- It feels like a pile of random events: things happen *to* you without cause.
- It reads as partisan: any real party coded as the villain or hero.
- Real people appear: no real politicians' names or likenesses, living or dead.
- Graphics come before depth: a pretty shell over a shallow simulation.
- Spreadsheet fatigue: a turn feels like clicking through menus with no drama.
- **It looks AI-generated or generic, anywhere, at any stage.** No template look: no default component-library styling, no purple/blue gradients, no glassmorphism cards, no emoji as icons, no generic system fonts, no lorem-style placeholder copy. Every screen should look art-directed for *this* game (see §9.1). This applies to throwaway debug screens the author will see, too.

## 3. Constraints

- **Static hosting only** (Vercel free tier). No server, no database, no paid APIs, no live LLM calls.
- **All text is pre-written or generated from templates plus state.**
- **Saves are local** (IndexedDB), with export/import to a file so friends can share saves.
- **A seeded, deterministic RNG.** The same seed plus the same inputs gives the same run.
- **The simulation engine is pure TypeScript** with no React, DOM or three.js imports. It runs headlessly in Node for tests and balance runs.
- **3D assets are free and CC0** (Poly Haven, CC0 Sketchfab), compressed (Draco/KTX2), lazy-loaded per route, with quality tiers.

## 4. Decisions made with the author

| Topic | Decision |
|---|---|
| Setting | Real countries, fictional people. |
| Playable countries | US, UK, Bangladesh. Other real countries take part diplomatically but can't be played. |
| Parties | Real party names and colours (e.g. Republican/Democrat; Conservative/Labour/Lib Dem/Reform UK/SNP/Green; BNP/Awami League/Jamaat-e-Islami/NCP/Jatiya Party). Every party runs on the same rules. No real logos or electoral symbols; we draw simple original badges. Every person is fictional. |
| Tone | Serious thriller (*House of Cards*, *Borgen*). Humour only comes from the situation, never from slapstick. |
| Modes | **New Election:** pick any party and fight the opening election, then play whatever result you got. **Present Day:** start from the real current situation, with real seat counts and the real governing/opposition parties, but fictional leaders. |
| Role | Ruling party **or** opposition, chosen at the start. Roles flip during a run: losing an election makes you opposition (if your party keeps you), and toppling the government puts you in power. |
| Victory | Depends on the country. **Bangladesh: survival**, scored by how long you stay in power or a credible contender. **US/UK: legacy score**, a "verdict of history" at the end of a run. |
| Player darkness | **Full darkness.** The player can order anything a real leader could: surveillance, blackmail, arrests of rivals, violent crackdowns on protesters, vote rigging, political killings, using the army to stay in power. Consequences are heavy and long-lived (see §7.12). |
| Audience | The author and friends. Light tutorial, no monetisation. |
| Stack | TypeScript, React, three.js / React Three Fiber, zustand, globe.gl or three-globe. Not Unreal, Unity or Godot. |

## 5. Approaches considered

- **A. Stats plus an event deck.** Headline stats and a big list of conditional events. Fast and easy to balance, but it produces exactly the "random event pile" this game must avoid; memory and delayed fallout end up as special cases.
- **B. Characters with memory, plus written story pieces ("storylets").** Every important person is a lightweight agent with traits, goals, secrets and a memory ledger. Content is written as storylets that fire only when the state matches, cast real characters into their roles, and can schedule consequences months later. Rich and varied, with the writing quality a thriller needs.
- **C. Full simulation, little writing.** Each legislator votes by their own calculation, there's a real economic model, and events are mostly generated. Very emergent, but the prose comes out generic, it's hard to balance, and the drama is weak.

**Chosen: a merge, led by B.** The author handed the call to me. Storylets and agents with memory are the backbone (B). Individual legislators and a light, lagged economy model come from C, where the numbers matter. A small set of readable headline stats comes from A, so the top bar and dashboards stay legible. Rationale: B delivers the "same event, different run" pillar, C makes votes and the economy feel real rather than scripted, and A keeps the game readable.

## 6. The game

### 6.1 Core loop

**Time runs day by day, and the player chooses how far to advance** (decided by the author):

- The simulation's base tick is **one day**. The top bar has **Next Day · Skip Week · Skip Month** (plus "skip to next event" as my call).
- A skip **stops automatically** when something needs you: a crisis, a scheduled vote, an incoming call, a scandal breaking, an election night. You can't sleepwalk through a coup.
- Systems tick at their natural rhythm: daily (news, crises, AI moves, leaks), weekly (PMQs in the UK, whip counts, the polling digest), monthly (economy figures, approval trend, budget).
- **"Turn" in the rest of this doc means one day.** Scheduled consequences use days (e.g. "in 30–90 days").

1. **Morning briefing.** Newspapers (generated from the previous day's events, or a digest after a skip), the briefing folder (intelligence, polls, warnings), and phone messages waiting.
2. **Act.** Move between rooms and spend resources on actions. Crises can **interrupt** and demand an answer before you continue.
3. **Advance.** Choose a day, a week or a month. The engine resolves each day in order: votes due, AI agents act (rivals scheme, leaders react, journalists dig), the consequence queue fires, storylets trigger, and periodic ticks run.
4. **Fallout.** A summary of what happened, followed by the next morning's briefing.

### 6.2 Resources

- **Action Points (AP):** your time. A budget that **refills weekly** *(my call)*, so skipping a week with points unspent wastes them. Not bankable. Every meaningful action costs AP. This is the "you can't do everything" pressure.
- **Political Capital (PC):** bankable influence, earned from wins, approval and party unity, and spent on hard asks: whipping a rebel, forcing a bill through, calling in a favour, sacking a powerful minister. It can go negative, and while it is, every action is harder.
- **Treasury / budget:** national money, governed by the economy and budget decisions.

### 6.3 Headline stats (fixed top bar on every page)

Date · Approval · Treasury · Stability · Political Capital · AP remaining · **Next Day / Skip Week / Skip Month**.
In opposition the bar shows your party's poll share and leadership security in place of Treasury.

### 6.4 Rooms (one route each)

Every room's action list depends on **role** (government/opposition) and **country**.

| Route | Room | Government actions (examples) | Opposition actions (examples) |
|---|---|---|---|
| `/office` | **Office hub** | Desk, phone, papers, briefing folder, doors to every room | Same hub, an opposition office |
| `/cabinet` | **Cabinet room** | Appoint/fire/reshuffle ministers; assign briefs; confront ministers about secrets or leaks | Shadow cabinet: appoint shadows, manage rivals inside the party |
| `/parliament` | **Chamber** | Live seat map; introduce bills; whip; trade deals; coalition management; survive no-confidence / impeachment | Oppose and amend bills; table no-confidence; win over rebels and minor parties; walkouts/boycotts (BD) |
| `/actions` | **Actions** | Laws, executive orders (US), budget, covert ops, media moves | Rallies, hartals (BD), investigations (US), opposition days (UK), alliance building |
| `/phone` | **Diplomacy** | Leader calls (compliment/insult/ask/threaten/promise), treaties, sanctions, summits | Calls with foreign embassies and leaders as "PM-in-waiting"; foreign backers |
| `/situation` | **Situation room** | 3D globe, tension heatmap, crises, military orders, intelligence | Briefings only, with limited intelligence (you don't control it) |
| `/press` | **Press room** | Speeches, interviews, spin, planned leaks, PMQs (UK) | Attack lines, leaks to friendly outlets, interviews |
| `/elections` | **Elections** | Map (electoral college / constituencies), polls, campaigns, by-elections | Same; primaries in the US |
| `/newgame`, `/load`, `/epilogue` | Meta pages | New game (country, mode, party, role, seed), load/save, end-of-run verdict | |

**Ripple rule:** every action goes through the shared engine, so its effects land everywhere. Example: firing a minister angers their faction, so that faction's MPs become rebels, a bill fails in Parliament, the press runs "Government in chaos", approval drops, and a foreign leader who liked that minister cools on the next call.

### 6.5 Who you are, and your role *(my call, open to change)*

- **You are one fictional person, the leader of your chosen party**, for the whole run. Your office changes; you don't.
- **Role is derived from your party's position**, not a two-value switch: `head` (PM/President), `juniorPartner` (coalition partner: you hold a ministry and can walk out), `opposition` (official opposition leader), `minorOpposition` (small-party leader, e.g. Greens, SNP, Lib Dems, Jamaat, NCP, Jatiya Party: kingmaker, deal-maker, by-election hunter), `extraParliamentary` (BD: boycotting or shut out). Rooms and storylets filter on role. Minor parties are playable but hard.
- **US specifics:** the out-party role is Senate Minority Leader. To become President you must win your party's primary, then the general election. If you're President and lose re-election, or are removed by impeachment (the Vice President takes over), the run ends and legacy is scored. Losing the primary or general as Minority Leader also ends the run.
- **When you're not playing them,** the US, UK and Bangladesh are ordinary foreign nations: a leader, a relationship, an election timer that can swap the leader, and a light economy. A full legislature is simulated only for the country you play. Cross-country storylines (e.g. a UK election bringing a new PM into your US diplomacy) come from that election timer plus storylets.

### 6.6 Losing and winning

**Run ends (game over)** when your party removes you (leadership challenge, primary loss, coalition partners walk), you're impeached and convicted, arrested or exiled, or killed or deposed in a coup (Bangladesh, rare). Losing an election is *not* game over: you become opposition, unless the party then removes you.

**Scoring**
- **Bangladesh, survival:** months as a relevant power player (in government or as a credible opposition leader). Bonus for surviving specific danger points (a caretaker transition, a mass uprising, an army ultimatum).
- **US/UK, legacy:** computed at the end of the run from laws passed (weighted by significance), economic record, wars started or avoided, crises handled, scandals, approval at exit and terms served. Shown as a "verdict of history" newspaper epilogue with a letter grade and a few written verdict paragraphs.
- **US hard cap:** two terms (22nd Amendment), so the run ends on schedule.
- **UK run end** *(my call)*: when you stop leading your party (removed, lose your seat, or choose to retire with a resignation-honours epilogue), or after a hard cap of 20 years. Legacy counts achievements in government only. Time in opposition scores nothing, but rebuilding to win back power is how you get more government time.
- **Bangladesh run end** *(my call)*: when you fall (arrest, exile, coup, death, party removal) or after 25 years, which counts as a "survived" victory ending. Time in opposition counts toward survival only while you remain a credible contender (your party holds seats or can mobilise the street).

## 7. Simulation architecture

### 7.1 Principles

- `engine/` is pure TypeScript with no UI imports. The UI only reads state and dispatches actions.
- State is a single serializable plain-JSON object: no classes, no functions in state.
- `step(state, action, rng) → { state, log }` for player actions, and `endTurn(state, rng) → { state, log }` for the month.
- The RNG is seeded and its state is stored inside the game state, so saves replay deterministically.
- Everything that varies per run is in state; everything authored (storylets, country packs, templates) is static data.

### 7.2 State model (top level)

```
GameState {
  meta: { version, seed, rngState, turn, date, countryId, mode, role }
  stats: { approval, stability, treasury, politicalCapital, ap }
  economy: { gdpGrowth, inflation, unemployment, debt, ...country extras }
  characters: Record<id, Character>        // everyone who matters
  factions: Record<id, Faction>            // party wings + society blocs
  parties: Record<id, Party>
  legislature: { chambers: Chamber[] }     // seats → member ids
  regions: Record<id, Region>              // states / constituencies + voter blocs
  nations: Record<id, Nation>              // foreign countries + leader id
  media: { outlets: Record<id, Outlet> }
  facts: Record<id, Fact>                  // secrets & knowledge
  scandals: Record<id, Scandal>
  bills: Record<id, Bill>
  crises: Record<id, Crisis>
  queue: ScheduledConsequence[]            // delayed fallout
  flags: Record<string, number|boolean>    // storyline state
  history: LogEntry[]                      // for newspapers, epilogue
}
```

### 7.3 Characters and memory

- **Traits (0–1):** ambition, loyalty, integrity, competence, temper, vanity, pragmatism, hawkishness, plus a faction and ideology position.
- **Secrets:** links to `Fact`s about them (affair, corruption, past statement, health).
- **Memory ledger:** a list of entries `{ about: id, kind: 'humiliated'|'betrayed'|'promoted'|'complimented'|'promiseKept'|'promiseBroken'|…, weight, turn, decay }`. Opinion of someone = trait bias + the sum of decayed ledger weights. Humiliation and betrayal decay very slowly: that is the grudge.
- **Goals:** each AI character has a current goal (e.g. "become leader", "protect my seat", "get a post"), and the monthly AI step picks actions that serve it: plotting, leaking, defecting, demanding a post, briefing journalists.
- **Succession:** when a foreign leader or minister is replaced, the successor inherits a configurable fraction of the predecessor's ledger (party continuity), or none (revolution or coup).

### 7.4 Facts, leaks and scandals

- **Fact:** `{ id, subject, severity, evidence 0–1, knownBy: id[] }`. Journalists, intelligence services and rivals gain facts through their actions.
- Each turn, every holder may leak based on motive (grudge, ambition, money) versus risk.
- **Scandal:** created when a fact goes public. It moves through **rumour → story → investigation → hearings/charges → resolution** and has `heat` and `evidence`. Cover-ups (denials, firing the witness, pressuring the outlet) can cool it short-term but create *new* facts that make it far worse if they leak. That is the compounding.

### 7.5 Storylets (written content)

A storylet is static data:

```
{ id, countries: ['UK','*'], roles: ['gov'],
  when: (s) => predicate on state,
  weight: (s) => number,
  cast: { minister: { from: 'cabinet', where: c => c.traits.ambition > .7 && hasSecret(c) } },
  cooldown, once?,
  text: template with {minister.name}, {minister.brief}, etc.,
  choices: [{ label, cost: {ap, pc}, requires?, effects: [...], schedule: [{inTurns: [3,9], storylet: 'x' | effects}] }] }
```

- **Casting** fills the roles from live characters, which is the main source of variety: the same storylet stars different people in different runs, and their traits and history change how it reads and which choices are available.
- **Scheduled consequences** go into `queue` with a turn window. When they fire, their conditions are re-checked against the then-current state, so a bribe from turn 8 can surface in turn 31 only if the witness is still angry.
- **Chains:** storylets set flags and schedule others, forming multi-month arcs (an investigation, an affair, a coup plot, a treaty negotiation).
- Storylets are authored in TypeScript (type-checked predicates), grouped per country and theme.

### 7.6 Legislature

- Every seat holds a lightweight **member** (id, party, faction, region lean, loyalty to leader, rebelliousness, ambition, and opinion of you from the memory system). (Only for the country being played; see §6.5.) US: 435 House + 100 Senate. UK: 650 Commons (Lords abstracted as a revising chamber). BD: 300 directly elected seats + 50 reserved women's seats.
- **Vote** for a member = policy alignment + whip pressure (spent PC) + constituency opinion + personal opinion of the leader + deals made − rebellion urges. Factions move blocs; the player whips individuals or faction leaders.
- System-specific procedures are rule modules: filibuster/cloture and veto/override (US); the 1922 Committee and leadership rules, confidence votes and Lords ping-pong (UK); no-confidence, walkouts, boycotts, caretaker transition and the Article 70 floor-crossing ban (BD).

### 7.7 Public opinion and elections

- **Regions** (US states plus split districts for Maine and Nebraska; UK constituencies, possibly grouped into a smaller number of regions for performance; BD constituencies grouped by division) each contain **voter blocs** with issue weights.
- Approval and vote intention per bloc come from policy outcomes, economy, scandals, media coverage and campaign spend.
- **Polls** are generated from true opinion plus noise and per-pollster bias, so you never see the truth exactly.
- **Elections:** US electoral college + House + Senate, midterms and primaries; UK first-past-the-post by constituency, snap elections; BD first-past-the-post, election-commission credibility and boycott dynamics. Campaigns: rallies, ads, ground game, debates (storylets).

### 7.8 Economy (light model)

GDP growth, inflation, unemployment, debt, treasury, plus country extras (BD: remittances, garment exports, reserves, IMF programme). Policies have **lagged** effects (they take effect over months). World shocks come from the diplomacy and crisis systems. It is deliberately simple and readable: it feeds opinion and constrains the budget.

### 7.9 Diplomacy and the world

- **About 35 non-playable nations** with a fictional leader each. Proposed set: Canada, Mexico, Brazil, Argentina, France, Germany, Italy, Spain, Poland, Ukraine, Russia, Turkey, Israel, Iran, Saudi Arabia, UAE, Qatar, Egypt, Nigeria, South Africa, Ethiopia, India, Pakistan, China, Japan, South Korea, North Korea, Taiwan, Indonesia, Myanmar, Vietnam, Australia, Malaysia, Sri Lanka, Nepal. Plus the EU, UN and IMF as institutional actors. The non-player versions of the US, UK and BD also exist when you aren't playing them.
- **Leader personality:** vanity, pride, pragmatism, aggression, ideology, domestic pressure.
- **Calls:** compliment / insult / ask / threaten / promise. The result depends on personality, current relation and memory. **Promises are tracked**: breaking one writes a slow-decaying `promiseBroken` entry.
- **Treaties, sanctions, summits, aid, arms deals.**
- **World tension:** a per-region and per-pair tension value driving the globe heatmap. **Crises** escalate on a ladder (statement → sanctions → mobilisation → skirmish → war) and are managed from the situation room.
- Foreign leaders can fall (election, coup, death), which resets or carries over their memory as in §7.3.

### 7.10 Media

Outlets with a political lean, reach and a relationship with you, plus journalists as characters (who dig up facts). The **newspaper** each morning is assembled from that turn's log through headline and body templates, with tone set by each outlet's lean. The same event gets different headlines in different papers.

### 7.11 AI turn

At end of turn, in order: economy tick → legislature votes due → each AI character acts on its goal → foreign leaders act → journalists dig and leak → consequence queue fires → storylet selection (weighted, with cooldowns and per-turn caps) → opinion and poll update → check end conditions → write the log.

### 7.12 Dark actions

- Dark actions (crackdowns, arrests of rivals, rigging, killings, coups/emergency rule) are available to **every party equally**. No party is written as uniquely violent, and storylets never re-enact specific real atrocities or name real victims.
- Each dark action creates **Facts** (who ordered it, who carried it out, evidence). Those facts can leak years later through the normal leak and scandal system, and the people who carried it out remember: they become witnesses, blackmailers or defectors.
- Consequences reach every system: foreign sanctions and frozen aid, army and police loyalty shifting, martyrs feeding uprisings, international court cases, trials after you lose power, and successors digging up the past.
- Dark actions are often effective in the short term. The thriller tension is that they work, and that the bill arrives later.
- The writing is serious and unglamorous: consequences are shown through reports, testimonies and headlines, not gore.

## 8. Country packs

Each country is a data pack: `rules` (which procedure modules), `regions`, `parties`, `factions`, `chambers`, `storylets`, `templates`, `presentDay` (starting seat counts and parties), `victory` ('survival' | 'legacy').

**United States.** President or Senate Minority Leader (opposition). Electoral college (50 states + DC, with Maine and Nebraska split). House, Senate, filibuster, veto, executive orders that courts can strike down, Supreme Court vacancies, governors, midterms, primaries, impeachment (House majority, Senate two-thirds), 22nd Amendment. Party factions: e.g. MAGA/populist vs establishment Republicans; progressive vs moderate Democrats.

**United Kingdom.** Prime Minister or Leader of the Opposition. 650 constituencies, first-past-the-post, whips, backbench rebellions, the 1922 Committee and Labour leadership rules, PMQs (a weekly mini-encounter in the press/parliament room), reshuffles, the Chancellor relationship and the budget, Lords, devolution pressure (SNP, Wales, Northern Ireland), by-elections, snap elections. Party factions: e.g. One Nation vs right-wing Conservatives; Starmerite vs left Labour; Reform UK's rise.

**Bangladesh.** Prime Minister or Leader of the Opposition (or an extra-parliamentary leader when boycotting or shut out). 300 constituencies + 50 reserved seats, the Article 70 floor-crossing ban, hartals and street power, student movements, the army's patience as a hidden variable, the election commission and caretaker-government question, judicial pressure, arrest and exile risks, the balance between India, China and the US, Rohingya refugees, the garment sector, remittances, IMF programmes, floods and cyclones. The Awami League's banned status (in Present Day mode) is a live storyline: lifting or keeping the ban, underground networks, unrest. **Survival** scoring.

**Present Day facts** (seat counts, governing parties, legal statuses) are verified during the content pass and stored with the date they're accurate to.

## 9. Presentation

### 9.1 Shell

- Vite + React SPA with React Router, one route per room, plus the fixed top bar.
- zustand store wraps the engine state; UI components dispatch engine actions.
- Each room has a **2D UI layer** (always) and an optional **3D scene** behind or beside it, lazy-loaded.
- **Visual direction (hard requirement: never generic or AI-slop-looking).** The look is built from the world of real government: dossiers, briefing folders, wire-service teletype, broadsheet newspaper typography, redaction bars, rubber stamps, classified-cover-sheet markings, embossed seals, worn leather and brass. Each country gets its own material palette (e.g. US federal navy and parchment, UK Whitehall green leather and red despatch box, BD bottle green and red with Bangla-script accents).
  - Custom type pairing (a serious serif for headlines and documents, a typewriter/mono for intelligence material, a clean grotesk for interface data), self-hosted.
  - Hand-built components with real texture, not a UI kit with its default look.
  - Motion is restrained and physical (paper slides, stamps landing, a teletype printing), never bouncy.
  - At build step 2, the author approves visual mockups of the hub, top bar and one room before the rest is built.

### 9.2 3D (build step 5)

- Scenes: office, cabinet room, parliament chamber (a different layout per country: US House/Senate, the UK Commons benches, the Jatiya Sangsad), then the globe.
- PBR materials, HDRI environment lighting, baked lightmaps/AO where possible, post-processing (tone mapping, SSAO, bloom, depth of field) on higher tiers.
- CC0 glTF assets, compressed with Draco and KTX2. Each scene loads only when you enter its room.
- **Quality tiers** (Low / Medium / High / Ultra) chosen automatically by GPU detection and overridable in settings. Low tier = 2D-only fallback.
- **Globe:** globe.gl/three-globe with Natural Earth country polygons (public domain), a tension heatmap, crisis markers and arcs for treaties and sanctions.

### 9.3 Portraits

Stylised and generated (layered SVG or silhouette style) per character from traits and seed. They can be replaced by images supplied later, mapped by character id or archetype.

## 10. Saves

IndexedDB via a small wrapper. Multiple slots, autosave at each End Turn, manual save, and **export/import as a file** (so friends can share runs). Saves carry a version, and migrations run on load.

## 11. Testing and balance

- Unit tests (Vitest) for the engine: RNG determinism, memory decay, vote calculation, scandal progression, queue firing, save round-trip.
- **Headless simulation runs:** a simple bot plays thousands of seeded runs in Node; we track distributions (e.g. Bangladesh median survival, UK legacy spread, how often storylets fire, dead content that never triggers) to balance before playtesting.
- Storylet linter: checks templates reference valid cast roles, flags, and that every scheduled storylet id exists.

## 12. Build phases

The author's order, refined:

1. **Simulation core:** state, RNG, save/load, action system, end-turn pipeline, characters and memory, facts/scandals, storylets and queue, minimal economy. Headless tests. A plain debug UI to poke it.
2. **UI shell:** routes for every room, top bar, navigation, the 2D versions of each room.
3. **Cabinet and parliament systems** (US first).
4. **Elections and diplomacy** (US first), then the world with ~35 nations.
5. **3D scenes**, then the globe.
6. **Content pass**: a large storylet library, news templates, balancing.

**Country rollout:** the US is fully playable first (steps 1–6), then the UK pack, then Bangladesh. The engine stays generic from step 1 so the later packs are data plus rule modules.

**First implementation plan:** covers phase 1 only.

## 13. Left to the builder (my calls, open to change)

- The exact AP budget, PC formulas, decay rates and all balance numbers: tuned with headless runs.
- UK constituency granularity (all 650 vs grouped regions) is decided by performance testing; the seat map shows all 650 either way.
- Library choices within the stack (React Router, idb-keyval, Vitest) and the folder layout.
- How "light" the economy model is, as long as it is readable and lagged.
- Working title.
- Exact list of non-playable nations (the proposed 35 can shift).
