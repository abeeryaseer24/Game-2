# Phase 1: Simulation Core — Implementation Plan

**Goal:** A pure-TypeScript, deterministic, headless simulation of one playable country (the US data pack). It covers day-by-day time with skips that stop on interrupts, weekly AP, bankable PC, characters with memory ledgers, facts → leaks → compounding scandals, storylets with role casting, a delayed-consequence queue, a lagged light economy, save/load, and a headless balance runner.

**Architecture:** `src/engine/` holds every rule and imports nothing from UI or browser code. The whole game is one plain-JSON `GameState`. The public entry points `createGame`, `step` and `advance` clone the input state once (`structuredClone`) and then mutate the draft. The RNG state lives inside `GameState.meta.rng`, so a save replays exactly. Authored content (country packs, storylets) is static TypeScript data under `src/packs/`. Anything that sits in state, such as queued consequences and promises, uses a serializable condition/effect DSL and never holds functions. `src/persist/` wraps IndexedDB for slots and export/import and is the only browser-facing module.

**Tech stack:** TypeScript 5 (strict), Vitest, tsx (headless scripts), idb-keyval and fake-indexeddb (tests only). Vite, React and the rest of the UI stack arrive in phase 2.

**Spec:** `docs/design/design.md` (approved). Read §6.1–6.6 and §7 before starting.

## Global constraints

- `src/engine/**` must not import React, DOM, three.js, idb or anything under `src/persist`. A test enforces this.
- State is plain JSON only: no classes, functions, `Map`, `Set`, `Date` objects or `undefined`-dependent semantics. `JSON.parse(JSON.stringify(s))` must deep-equal `s`.
- Same seed + same action sequence ⇒ an identical state. Never call `Math.random` or `Date.now` inside the engine.
- Real countries and party names, fictional people only. No real politicians' names anywhere in data.
- Every party runs on the same rules. Dark actions are available to every role and party alike.
- No Claude, AI-tool or plugin names in files, folders, commits or comments. Commits use the author's git identity with plain messages.
- Phase 1 builds no screens. The debug console is delivered as a **mockup for approval** (Task 12), and building it waits for the author.

## Fixed numbers (first pass; tuned later via the balance runner)

| Thing | Value |
|---|---|
| Time base | 1 day. A week starts on Monday; a month starts on the 1st (UTC calendar). |
| AP | 10 per week, reset (not added) every Monday. Unspent AP is lost. |
| PC | starts 20, capped at 100, may go down to −50. While PC < 0 every action costs +1 AP. |
| Stats ranges | approval, stability, leadershipSecurity: 0–100; treasury in $bn (unbounded) |
| Storylets | at most 1 random storylet per day, base daily chance 0.12; queued storylets always fire if their condition holds |
| Pending decision | expires after 7 days (default), then applies `defaultChoice` (default: last choice) |
| Leak base | `p = 0.01 · motive · (0.5 + severity) · (0.3 + 0.7·evidence) · (1 − risk)` per holder per day |
| Scandal | heat on break `20 + 60·severity`; daily `heat = heat·0.97 + 1.5·evidence·severity` (+0.005 evidence/day while in investigation) |
| Stage gates | rumour→story: ev ≥ .4 & heat ≥ 30 · story→investigation: ev ≥ .6 & heat ≥ 45 · investigation→hearings: ev ≥ .8 & ≥ 30 days in stage · hearings resolve after 60 days: ev ≥ .85 ⇒ `charged` else `cleared` · any stage: heat < 8 ⇒ `fizzled` |
| Cover-up | heat −25. Creates a cover-up fact (severity +0.2, evidence .5) linked to the scandal. If it goes public while the scandal is open: heat +35, evidence +0.2. |

Memory kinds (default weight / half-life in days):

| kind | weight | half-life |
|---|---|---|
| complimented | +0.15 | 45 |
| favour | +0.30 | 180 |
| promoted | +0.50 | 240 |
| promiseKept | +0.30 | 300 |
| insulted | −0.25 | 200 |
| threatened | −0.30 | 400 |
| humiliated | −0.60 | 900 |
| promiseBroken | −0.50 | 1000 |
| sacked | −0.70 | 1200 |
| betrayed | −0.80 | 1500 |

`opinion(a, b, day) = clamp(−1, 1, bias + Σ weight · 0.5^(age/halfLife))`, where `bias = 0.4·(1 − |ideoA − ideoB|/2) − 0.2 + 0.3·(loyalty − 0.5)·[same party] + 0.1·[same party]`. Entries whose decayed magnitude falls below 0.02 are pruned on the monthly tick.

## Review focus

1. **Skip into a blocking decision.** If a decision is pending, `advance` must refuse to move (`stoppedBy: 'pendingDecision'`), not silently auto-resolve it. Test in Task 9.
2. **Character removed between scheduling and firing.** A queued consequence or pending decision whose cast member is now dead, detained or gone must skip cleanly (condition `alive`), not crash or name a ghost. Test in Task 7.
3. **Save from an older version / corrupt import.** `deserialize` must reject non-JSON and wrong-shape input with a readable error, and run migrations in order. Test in Task 10.
4. **Spending what you don't have.** Actions with insufficient AP, a PC floor breach, the wrong role or a missing target must be rejected with a reason, leaving state untouched (same object returned). Test in Task 8.
5. **Long skips stay deterministic.** One Skip Month must equal thirty Next Days with the same seed. Test in Task 9.

## File structure

```
package.json, tsconfig.json, vitest.config.ts, .gitignore
src/engine/
  types.ts        all state + content types (single source of names)
  rng.ts          seeded sfc32 RNG over state-held array
  time.ts         day index ⇄ ISO date, week/month boundaries
  ids.ts          deterministic id allocation
  log.ts          history log helper
  memory.ts       ledger add/decay/opinion/inherit
  conditions.ts   serializable Condition DSL evaluator
  effects.ts      serializable Effect DSL applier + ref resolution
  facts.ts        fact creation, knowledge, leak roll
  scandals.ts     scandal lifecycle, cover-up compounding
  economy.ts      lagged policy pipeline + monthly tick, approval drift
  storylets.ts    eligibility, casting, templating, pending decisions
  queue.ts        scheduling and firing delayed consequences
  ai.ts           AI characters: goals, journalists digging, briefing
  actions/        registry.ts + one file per generic action family
  pipeline.ts     advanceDay order, advance(day|week|month) with stops
  game.ts         createGame, step, deriveRole, end conditions
  save.ts         serialize / deserialize / migrations
  lint.ts         storylet linter
  index.ts        public API barrel
src/packs/us/     pack.ts (parties, factions, chambers, people, economy), storylets.ts, names.ts
src/packs/index.ts  pack registry
src/persist/saves.ts  IndexedDB slots + export/import text
scripts/balance.ts    headless bot runs → distribution report
tests/            mirrors src (engine/*.test.ts, packs/us.test.ts, persist/saves.test.ts)
```

---

### Task 1: Project scaffold, RNG, time, ids

**Files:** create `package.json`, `tsconfig.json`, `vitest.config.ts`, `.gitignore`, `src/engine/rng.ts`, `src/engine/time.ts`, `src/engine/ids.ts`, `tests/engine/rng.test.ts`, `tests/engine/time.test.ts`, `tests/engine/purity.test.ts`

**Produces:**
- `type RngState = [number, number, number, number]`
- `seedRng(seed: string): RngState` (cyrb128 → sfc32 state, warmed 15 draws)
- `class`-free helper `rng(state: RngState)` returning `{ float(): number; int(lo, hi): number /*inclusive*/; chance(p): boolean; pick<T>(xs: T[]): T; weighted<T>(xs: T[], w: (x: T) => number): T | undefined; range(lo, hi): number; normal(mean, sd): number }`. It mutates `state` in place.
- `dayToIso(startIso: string, day: number): string`, `isMonday(iso)`, `isFirstOfMonth(iso)`, `daysBetween(aIso, bIso)`
- `newId(s: { meta: { nextId: number } }, prefix: string): string` → `${prefix}-${n}`

- [ ] Tests: the same seed gives the same 1000 floats, different seeds diverge, `int(1,6)` covers 1..6 and nothing else, `weighted` never returns a zero-weight item, a state copied mid-sequence continues identically. `dayToIso('2026-12-01', 31) === '2027-01-01'`, `isMonday('2026-12-07') === true`. Purity test: no file under `src/engine` matches `/from ['"](react|three|idb-keyval|@react-three|globe\.gl)|\.\.\/persist|document\.|window\./`.
- [ ] Run `npx vitest run` → fails (modules missing).
- [ ] Implement.
- [ ] `npx vitest run` and `npx tsc --noEmit` pass.
- [ ] Commit `Scaffold engine package with seeded RNG and calendar`.

### Task 2: State types and memory ledger

**Files:** create `src/engine/types.ts`, `src/engine/memory.ts`, `tests/engine/memory.test.ts`

**Produces (types.ts; later tasks use these names exactly):**
- `Role = 'head'|'juniorPartner'|'opposition'|'minorOpposition'|'extraParliamentary'`
- `Traits { ambition, loyalty, integrity, competence, temper, vanity, pragmatism, hawkishness }` (0–1)
- `MemoryKind` (the 10 kinds above), `MemoryEntry { about: string; kind: MemoryKind; weight: number; day: number; halfLife: number }`
- `CharacterKind = 'player'|'minister'|'legislator'|'partyFigure'|'journalist'|'official'|'donor'|'activist'|'foreignLeader'`
- `Character { id, name, title, kind, partyId: string|null, factionId: string|null, outletId: string|null, traits, ideology /*−1..1*/, status: 'active'|'detained'|'exiled'|'dead'|'retired', post: string|null, goal: Goal, memory: MemoryEntry[] }`
- `Goal = { kind: 'loyal'|'getPost'|'protectSeat'|'becomeLeader'|'expose'|'profit'; target: string|null }`
- `Party { id, name, shortName, colour, ideology, inGovernment: boolean }`, `Faction { id, partyId, name, ideology, strength /*0–1*/, mood /*−1..1*/ }`, `Chamber { id, name, seats: number, byParty: Record<string, number> }`
- `Fact`, `Scandal`, `Outlet`, `PendingDecision`, `ScheduledItem`, `PromiseRecord`, `Condition`, `Effect`, `LogEntry`, `Economy`, `PolicyEffect`, `Stats`, `Meta`, `GameState` (fields defined in the tasks that own them; declared here)
- `Meta { version: number; seed: string; rng: RngState; nextId: number; day: number; startDate: string; date: string; countryId: string; mode: 'presentDay'|'newElection'; role: Role; playerId: string; playerPartyId: string; ended: null | { reason: string; day: number } }`
- `Stats { approval, stability, treasury, politicalCapital, ap, leadershipSecurity }`

**Produces (memory.ts):** `MEMORY_DEFAULTS: Record<MemoryKind, { weight: number; halfLife: number }>`, `remember(c: Character, about: string, kind: MemoryKind, day: number, scale = 1): void`, `decayedWeight(e: MemoryEntry, day: number): number`, `opinion(s: GameState, fromId: string, aboutId: string): number`, `pruneMemory(c: Character, day: number): void`, `inheritLedger(from: Character, to: Character, fraction: number): void` (copies scaled entries, keeps original days).

- [ ] Tests: `humiliated` after 900 days is half of −0.6; a compliment is nearly gone after 1 year while a humiliation is still below −0.4 (the grudge); opinion is clamped to [−1, 1]; `inheritLedger(…, 0.5)` halves weights; `inheritLedger(…, 0)` copies nothing; prune drops only entries below 0.02.
- [ ] Fail → implement → pass → commit `Add state types and character memory ledger`.

### Task 3: Conditions, effects, log

**Files:** create `src/engine/conditions.ts`, `src/engine/effects.ts`, `src/engine/log.ts`, `tests/engine/effects.test.ts`

**Produces:**
- `Ref = string`, where `'$player'` is the player character, `'@role'` is a cast binding, and anything else is a literal id. `resolveRef(s, ref, cast: Record<string,string>): string | null`.
- `Condition` union: `{ all: Condition[] } | { any: Condition[] } | { not: Condition } | { flag: string; eq?: number|boolean; gte?: number } | { stat: keyof Stats; lt?: number; gt?: number } | { alive: Ref } | { opinion: { from: Ref; about: Ref }; lt?: number; gt?: number } | { factPublic: Ref; eq: boolean } | { role: Role[] }`
- `checkCondition(s, c: Condition | undefined, cast): boolean` (undefined ⇒ true; an unresolvable ref ⇒ false)
- `Effect` union: `{ stat: keyof Stats; delta: number } | { memory: MemoryKind; who: Ref; about: Ref; scale?: number } | { flag: string; set?: number|boolean; add?: number } | { fact: FactSpec } | { schedule: { inDays: [number, number]; storylet?: string; effects?: Effect[]; when?: Condition } } | { policy: PolicySpec } | { faction: string; mood?: number; strength?: number } | { status: Ref; to: Character['status'] } | { log: string; tags?: string[] }`
- `applyEffects(s, effects: Effect[], ctx: EffectCtx): void`, where `EffectCtx = { r: ReturnType<typeof rng>; cast: Record<string,string> }`. Stats are clamped to their ranges. `schedule` delegates to `scheduleItem` (Task 7) through an injected hook so the files avoid a cycle: effects.ts exports `setScheduler(fn)`.
- `log(s, kind: string, text: string, opts?: { tags?: string[]; refs?: string[] }): void` appends `LogEntry { day, date, kind, text, tags, refs }`. History is capped at the last 3000 entries.

- [ ] Tests: `{ stat:'approval', delta: 500 }` clamps at 100; memory effect on `@minister` writes into the bound character; an unresolvable `@ghost` in a condition returns false; `{ all: [] }` is true and `{ any: [] }` is false; the flag `add` accumulates.
- [ ] Fail → implement → pass → commit `Add condition and effect language`.

### Task 4: Facts and leaks

**Files:** create `src/engine/facts.ts`, `tests/engine/facts.test.ts`

**Produces:**
- `Fact { id, subjectId: string, kind: string, summary: string, severity: number, evidence: number, knownBy: string[], implicates: string[], public: boolean, createdDay: number, linkedScandalId: string|null }`
- `FactSpec = Omit<Fact, 'id'|'public'|'createdDay'|'linkedScandalId'> & { linkedScandalId?: string|null }` (refs allowed in subjectId/knownBy/implicates; resolved by the effect)
- `addFact(s, spec: FactSpec): Fact`, `learn(s, factId, charId): void`, `knownFactsAbout(s, subjectId, knowerId?): Fact[]`
- `leakMotive(s, holder: Character, fact: Fact): number` = `max(0, −opinion(holder, subject))` + 0.5 if the holder is a journalist + 0.3 if the holder's goal is `becomeLeader` and the subject is the player.
- `leakProbability(s, holder, fact): number`, using the formula in Fixed numbers; `risk = 0.8` if the holder is in `implicates`, else 0.2.
- `rollLeaks(s, r): Fact[]` goes over non-public facts and their active holders (not the player), and calls `breakScandal` (Task 5) for each leak. Returns the leaked facts.

- [ ] Tests: a holder who loves the subject (opinion ≥ 0, not a journalist, not ambitious) has probability exactly 0; an implicated holder leaks less than an unimplicated one with the same motive; a humiliated, high-evidence holder leaks within 400 days with seed `'leak-1'`; detained or dead holders never leak.
- [ ] Fail → implement → pass → commit `Add facts and leak model`.

### Task 5: Scandals and compounding cover-ups

**Files:** create `src/engine/scandals.ts`, `tests/engine/scandals.test.ts`

**Produces:**
- `ScandalStage = 'rumour'|'story'|'investigation'|'hearings'|'resolved'`, `Scandal { id, factId, subjectId, title, stage, heat, evidence, severity, startedDay, stageDay, coverUps: number, outcome: null|'fizzled'|'cleared'|'charged' }`
- `breakScandal(s, fact: Fact, r): Scandal`. Marks the fact public and adds a log entry. If `fact.linkedScandalId` points at an open scandal, it compounds that one (heat +35, evidence +0.2, capped at 1) and returns it. If the linked scandal is resolved, it opens a fresh scandal with severity +0.2.
- `tickScandals(s, r): void` (daily) applies the heat/evidence/stage rules from Fixed numbers. Approval drops by `heat·severity·0.004` per open scandal whose subject is the player, and by half that when the subject is a member of the player's party. On `charged` with the player as subject: leadershipSecurity −30, stability −5, flag `charged:<scandalId>`.
- `coverUp(s, scandalId, executorIds: string[], r): Fact` applies the cover-up rule and returns the new cover-up fact (subject = player, implicates = player + executors, knownBy = executors).

- [ ] Tests: a severity-.9/evidence-.9 fact walks rumour→story→investigation→hearings→`charged` within 200 days; a severity-.2/evidence-.1 fact fizzles; a cover-up lowers heat now, but once its fact breaks, heat ends higher than in a no-cover-up control run with the same seed (the compounding); a cover-up fact breaking after resolution opens a second scandal.
- [ ] Fail → implement → pass → commit `Add scandal lifecycle with compounding cover-ups`.

### Task 6: Lagged economy and opinion drift

**Files:** create `src/engine/economy.ts`, `tests/engine/economy.test.ts`

**Produces:**
- `Economy { gdpGrowth, inflation, unemployment, debtToGdp, trendGrowth, naturalUnemployment, targetInflation, baseDeficit /*$bn/yr*/, gdp /*$bn*/, pipeline: PolicyEffect[] }`
- `PolicySpec { label: string; growth: number; inflation: number; deficit: number; lagDays: number; durationDays: number }`; `PolicyEffect = PolicySpec & { startDay: number }`
- `addPolicy(s, spec: PolicySpec): void`, `policyStrength(p: PolicyEffect, day): number` (0 before start; linear ramp over `lagDays`; 1 until `start+lag+duration`; linear back to 0 over `lagDays`; expired effects are removed monthly)
- `tickEconomyMonthly(s, r): void`: growth moves 30% toward `trend + Σgrowth·k`, plus `normal(0, 0.1)`; inflation moves toward `target + Σinflation·k + 0.1·(growth − trend)`; unemployment moves toward `natural − 0.4·(growth − trend)`; treasury −= `(baseDeficit + Σdeficit·k)/12`; debtToGdp is recomputed.
- `tickOpinionMonthly(s, r): void`: approval moves 25% toward `50 + 4·(g − trend) − 3·(infl − target) − 2.5·(unemp − natural) + factionMood·5`, with `normal(0, 1)`. Stability moves 20% toward `55 + approval·0.2 − 10·openCrackdownFlags`.

- [ ] Tests: a stimulus has zero effect in its first week and reaches full strength after its lag; with no policies growth converges to trend ± noise over 24 months; a policy fully expires and leaves the pipeline; the treasury falls by the deficit over 12 months.
- [ ] Fail → implement → pass → commit `Add lagged economy and opinion drift`.

### Task 7: Storylets, casting, pending decisions, queue

**Files:** create `src/engine/storylets.ts`, `src/engine/queue.ts`, `src/engine/lint.ts`, `tests/engine/storylets.test.ts`, `tests/engine/queue.test.ts`

**Produces:**
- `CastSpec { from: (s: GameState) => Character[]; where?: (c: Character, s: GameState) => boolean; weight?: (c: Character, s: GameState) => number }`
- `Choice { label: string; cost?: { ap?: number; pc?: number }; requires?: (s, cast) => boolean; effects: Effect[]; outcome?: string /*template*/ }`
- `Storylet { id; countries: string[] /*'*' ok*/; roles: Role[] | '*'; when?: (s) => boolean; weight?: (s) => number; cast?: Record<string, CastSpec>; cooldownDays?: number; once?: boolean; queuedOnly?: boolean; interrupt?: boolean /*default true*/; expiresInDays?: number; defaultChoice?: number; title: string; text: string; choices: Choice[] }`. A storylet with zero choices is a news-only item: its `effects?: Effect[]` apply at once.
- `select` helpers in storylets.ts: `sel.cabinet`, `sel.party`, `sel.rivals` (same party, goal becomeLeader), `sel.journalists`, `sel.kind(k)`, `sel.all`. All return only `status === 'active'`.
- `castRoles(s, st, r, preset?: Record<string,string>): Record<string,string> | null` keeps cast members distinct and returns null when any role is unfillable.
- `renderTemplate(text, s, cast): string` replaces `{role.name}`, `{role.title}`, `{role.post}`, `{player.name}` and `{date}`. An unknown placeholder renders `[?]` (the linter catches it first).
- `PendingDecision { id, storyletId, cast, title, text, firedDay, expiresDay, interrupt: boolean }`
- `fireStorylet(s, st, cast, r): void` pushes a pending decision or applies a news-only storylet, records `lastFired[id]` and logs.
- `rollStorylets(s, r, library: Storylet[]): void` (daily random pick per Fixed numbers)
- `resolveChoice(s, pendingId, choiceIndex, r, library): { ok: true } | { ok: false; reason: string }` re-checks `requires`, pays the cost, applies effects and logs the rendered outcome.
- `expirePending(s, r, library): void`
- `ScheduledItem { id, fireDay: number, cast: Record<string,string>, when?: Condition, storylet?: string, effects?: Effect[] }`
- `scheduleItem(s, inDays: [number, number], payload, cast, r): void` rolls `fireDay` when scheduled and registers itself through `setScheduler`.
- `fireQueue(s, r, library): void` fires every item with `fireDay ≤ day`. It drops the item silently when `when` fails or any cast member is not active, re-casts a storylet's missing roles with the stored cast as preset, and calls `fireStorylet`.
- `lintStorylets(library: Storylet[]): string[]` checks that template placeholders reference cast roles or `player`/`date`, that `@role` refs in effects and conditions exist in the cast, that scheduled storylet ids exist, and that ids are unique.

- [ ] Tests: a storylet whose cast `where` matches no-one never fires; the same seed casts the same minister; `once` fires once in 1000 days; the cooldown is respected; `renderTemplate('{minister.name} resigns', …)` produces the bound name; a scheduled item fires inside its window; **a queued storylet whose cast character has died is dropped without error**; the linter flags `{ghost.name}`, an unknown `@ghost` and a missing scheduled id.
- [ ] Fail → implement → pass → commit `Add storylets with casting, pending decisions and consequence queue`.

### Task 8: Action system and generic actions

**Files:** create `src/engine/actions/registry.ts`, `src/engine/actions/people.ts`, `src/engine/actions/covert.ts`, `src/engine/actions/media.ts`, `tests/engine/actions.test.ts`

**Produces:**
- `ActionDef<P> { id: string; label: string; roles: Role[] | '*'; dark?: boolean; cost: (s, p: P) => { ap: number; pc: number }; validate?: (s, p: P) => string | null; resolve: (s, p: P, r) => void }`
- `registerAction(def)`, `getAction(id)`, `listActions(s): { id, label, dark, cost, available: boolean, reason: string | null }[]`
- `PlayerAction = { type: string; params?: Record<string, unknown> }`
- `PromiseRecord { id, to: string, key: string, dueDay: number, fulfilled: boolean }`. Promises are checked daily by the pipeline: an unfulfilled promise past its due day becomes `promiseBroken`, a fulfilled one becomes `promiseKept`.
- Generic actions (costs AP/PC):
  - `speech` (2/0): approval `+range(0.5, 2)`, halved per speech in the last 7 days (flag `lastSpeechDay`).
  - `praise {targetId}` (1/0): `complimented`.
  - `rebuke {targetId, publicly}` (1/0): `humiliated` if public, else `insulted`; public rebukes give +1 leadershipSecurity.
  - `promise {targetId, key, dueInDays}` (1/0): immediate `favour` at scale 0.5 plus a PromiseRecord.
  - `keepPromise {promiseId}` (2/3)
  - `sack {targetId}` (2/5, minister only): status `retired`, post null, `sacked` memory, faction mood −0.15, faction members remember `insulted` at scale 0.5.
  - `surveil {targetId}` (dark, 2/2): with probability .6 the player learns one non-public fact about the target. Always creates a fact (kind `surveillance`, severity .5, evidence .6, implicates player, knownBy an official if one exists).
  - `orderArrest {targetId}` (dark, 3/10): target `detained`; stability +3 now; fact severity .8, evidence .7, known by an official; target `betrayed`; target's party members `humiliated` at scale .4; schedules `{ inDays: [60, 400], effects: [stability −8, log] }`.
  - `leakFact {factId}` (2/0): the fact must be known by the player and not public; calls `breakScandal`; creates fact `leaker` (severity .3, evidence .3, knownBy the outlet's journalist).
  - `coverUp {scandalId, executorId}` (2/5): scandal open, subject is the player or a party member.
- `step(state, action): { state: GameState; log: LogEntry[]; error: string | null }` lives in game.ts (Task 9) and uses the registry. A `choose` action routes to `resolveChoice`.

- [ ] Tests: every rejection (not enough AP, PC would go below −50, wrong role, a target missing or not active, a game already ended) returns `error` and the **same state object**; PC < 0 adds 1 AP to the cost; `surveil` always leaves a fact implicating the player; `sack` drops faction mood; a broken promise writes `promiseBroken` on the due day.
- [ ] Fail → implement → pass → commit `Add action system with people, covert and media actions`.

### Task 9: Pipeline, game creation, US pack

**Files:** create `src/engine/pipeline.ts`, `src/engine/ai.ts`, `src/engine/game.ts`, `src/engine/index.ts`, `src/packs/index.ts`, `src/packs/us/pack.ts`, `src/packs/us/names.ts`, `src/packs/us/storylets.ts`, `tests/engine/pipeline.test.ts`, `tests/packs/us.test.ts`

**Produces:**
- `CountryPack { id; name; victory: 'legacy'|'survival'; startDate: string; termCapDays: number | null; parties: Party[]; factions: Faction[]; chambers: Chamber[]; outlets: Outlet[]; people: PersonSeed[]; economy: Omit<Economy,'pipeline'>; presentDay: { accurateTo: string; verified: boolean; governingPartyId: string; termStart: string }; offices: { head: string; opposition: string }; names: { first: string[]; last: string[] }; storylets: Storylet[]; stats: Omit<Stats,'ap'> }`
- `Outlet { id, name, lean /*−1..1*/, reach /*0–1*/, relation /*−1..1*/ }`
- `PersonSeed = Partial<Character> & { kind; partyId?; post? }` (key people are hand-authored; `generateCast` fills each party's bench, journalists and officials from `names`, seeded)
- `deriveRole(s): Role` covers `head` when the player's party is the governing party, `opposition` for the largest non-governing party by total seats, and `minorOpposition` otherwise. US: a non-governing party is always `opposition`.
- `createGame(opts: { countryId: string; partyId: string; mode: 'presentDay'|'newElection'; seed: string }): GameState` (`newElection` sets flag `openingElectionPending`; elections arrive in phase 4)
- `advanceDay(s, r, library): Interrupt[]`, in this order: date++ → Monday: AP reset, weekly AP log · 1st of month: economy, opinion, memory prune, AI goal review → promises due → AI characters act (`aiDaily`) → journalists dig → leaks → scandals tick → queue fires → pending decisions expire → storylets roll → end conditions.
- `Interrupt = { kind: 'decision'|'scandal'|'ended'|'monthlyReport'; refId: string|null; text: string }`. `monthlyReport` does **not** stop a skip.
- `advance(state, span: 'day'|'week'|'month'): { state; log: LogEntry[]; daysAdvanced: number; stoppedBy: Interrupt['kind'] | 'pendingDecision' | null }`. It refuses (0 days) if an interrupting decision is pending, and stops after the day on which any stopping interrupt happens.
- `aiDaily(s, r)`: a character whose goal is `becomeLeader` and whose opinion of the player is below −0.2 adds to flag `plot:<id>` daily with probability ambition·0.05. When a plot reaches 10, leadershipSecurity −5 and a fact (kind `plot`) is created. `expose`-goal journalists learn non-public facts that have evidence ≥ .3 with probability `0.01·competence`. The monthly goal review sets goals from traits and opinion: ambition > .7 with opinion < 0 ⇒ `becomeLeader`, journalist ⇒ `expose`, otherwise `loyal`/`getPost`.
- End conditions: leadershipSecurity ≤ 0 ⇒ `removedByParty`; the US term cap after `termStart + termCapDays` for a `head` ⇒ `termLimit`.
- US pack: Republican (#B5121B) and Democrat (#1F3F8C) parties; factions populist/establishment (R) and progressive/moderate (D); House 435 (220 R / 215 D) and Senate 100 (53 R / 47 D caucus), `accurateTo: '2025-01-03'`, `verified: false` (the content pass verifies); governing party Republican, `termStart: '2025-01-20'`, `termCapDays: 2922` (8 years); start `2026-12-01`; 4 fictional outlets with assorted leans; per party a leader (the player slot), 6 ministers or shadows, 4 rivals and backbench figures; 3 journalists, 2 officials (one intelligence, one security), 2 donors. All names are fictional.
- US starter storylets, enough to exercise every system: `leaky-cabinet`, `donor-favour` → `donor-calls-in` (queued only), `journalist-digging`, `aide-wants-post`, `protest-escalates` → `martyr-anniversary` (queued only), `quiet-week` (news-only).

- [ ] Tests: `createGame` for both US parties gives role `head` for Republican and `opposition` for Democrat; the state survives a JSON round trip; the US pack passes `lintStorylets` with zero errors; no pack name matches a list of real US politicians (guard list in the test); **`advance('month')` equals 30× `advance('day')` with the same seed and no interrupts**, checked with a seed and setup that has none; **`advance` refuses while an interrupting decision is pending**; skip week stops on the day a decision fires; AP resets to 10 on Monday; the run ends with `removedByParty` when security hits 0.
- [ ] Fail → implement → pass → commit `Add day pipeline, game creation and US starter pack`.

### Task 10: Save format and IndexedDB persistence

**Files:** create `src/engine/save.ts`, `src/persist/saves.ts`, `tests/engine/save.test.ts`, `tests/persist/saves.test.ts`

**Produces:**
- `SAVE_VERSION = 1`, `serialize(s: GameState): string` (envelope `{ format: 'mandate-save', version, savedAt: s.meta.date, state }`)
- `deserialize(text: string): GameState`. It throws `SaveError` with a readable message on bad JSON, a wrong format tag, a version newer than supported, or a missing `meta`/`stats`. It runs `MIGRATIONS[v]` in order from the file's version up to `SAVE_VERSION`.
- persist: `saveSlot(slot: string, s: GameState): Promise<void>`, `loadSlot(slot): Promise<GameState | null>`, `listSlots(): Promise<{ slot, date, countryId, day }[]>`, `deleteSlot(slot)`, `exportText(s): string` (= serialize), `importText(text): GameState` (= deserialize). The idb-keyval store is named `mandate-saves`.

- [ ] Tests: a round trip after 90 simulated days gives a deep-equal state, and continuing both the original and the loaded copy 30 days yields identical states; garbage, `{}`, a wrong format tag and version 999 each throw `SaveError`; a fake v0 envelope migrates; slots persist under fake-indexeddb.
- [ ] Fail → implement → pass → commit `Add versioned save format and IndexedDB slots`.

### Task 11: Headless balance runner

**Files:** create `scripts/balance.ts`, `tests/engine/headless.test.ts`; modify `package.json` (scripts `test`, `typecheck`, `balance`)

**Produces:** `runBot(seed: string, opts: { countryId; partyId; days: number }): RunSummary`, exported from `scripts/balance.ts` (bot: each Monday it spends AP on random available non-dark actions with probability .8 and dark ones with probability .1, and answers pending decisions with a random affordable choice), where `RunSummary = { seed, endedBy: string | null, daysPlayed, finalApproval, finalStability, scandals, charged, storyletFires: Record<string, number> }`. The CLI `npm run balance -- --runs 200 --days 730 --party rep` prints approval percentiles (p10/p50/p90), end-reason counts, scandals per run, storylet fire counts, and **dead storylets** (zero fires).

- [ ] Test: 10 bot runs of 365 days complete without throwing, two runs with the same seed produce identical summaries, and every non-queued starter storylet fires at least once across the 10 runs.
- [ ] Fail → implement → pass; run `npm run balance -- --runs 100 --days 730` and record the output in the commit message body.
- [ ] Commit `Add headless balance runner`.

### Task 17: Debug console mockup (for approval, not built)

_(Was Task 12; moved after the addendum tasks.)_

**Files:** create `docs/design/mockups/debug-console.html` (self-contained, static, fake data)

The phase-1 spec asks for "a plain debug UI to poke it", and the hard rule is that nothing looks generic and that mockups come before screens. So this task delivers one art-directed static mockup. It's an intelligence-desk "duty officer's log": a typewriter-mono teletype history, dossier cards for characters with their memory ledger shown as dated, stamped entries, scandal files with stage stamps, the queue as a docket of sealed envelopes, and a top bar with date, stats and Next Day / Skip Week / Skip Month. Fonts are self-hosted or loaded from a font CDN only in the mockup, never system defaults. The palette is the US material palette (federal navy, parchment, brass).

- [ ] Write the mockup, open it in the browser pane, screenshot it, check it against the anti-goal list (§2).
- [ ] Commit `Add debug console mockup`, push, and present it to the author. Building the console waits for approval.

### Tasks 13–16: Addendum 1 (money, regimes, names)

Spec: `docs/design/addendum-1-power-money-names.md`. All numbers live there.

- **Task 13, state additions and save v2.** Add `companies`, `powerBases` and `regime` to `GameState`, add `bio` to `Character`, add `tycoon` to `CharacterKind`, and add the `influence` goal. `SAVE_VERSION = 2` with migration `1 → 2` filling defaults. Test: a v1 save loads with democracy defaults.
- **Task 14, business.** `src/engine/business.ts` (`tickBusinessMonthly`), `src/engine/actions/business.ts` (`courtTycoon`, `regulate`, `nationalise`), plus US tycoon analogues and companies in the pack. Tests: a warm tycoon donates; a hostile owner's outlet drags approval; nationalising makes every other tycoon feel threatened; elites follow tycoon opinion.
- **Task 15, regimes.** `src/engine/regime.ts` (`tickRegimeMonthly`: base drift, coups, revolutions; `resolveUprising`), `src/engine/actions/regime.ts` (the head path and the opposition path). End reasons `deposed | overthrown | crushed | exiled`; dictatorship disables `removedByParty` and `termLimit`. Tests: each step's preconditions are refused cleanly; `proclaimRule` reaches dictatorship; a dictatorship with army 10 is eventually deposed; a successful uprising makes the player head; a failed one ends the run; storylets for the officers, the army ultimatum and a tycoon offering to fund the street lint clean.
- **Task 16, name file.** `applyNameOverrides(state, map)`: unknown ids are reported, not thrown; names only. `createGame` accepts `nameOverrides`. Test: overrides rename characters, companies, outlets and parties, and leave ids and logic untouched.

---

## Self-review notes

- Spec §12 phase 1 coverage: state (T2), RNG (T1), save/load (T10), action system (T8), end-turn pipeline (T9), characters + memory (T2, T9 ai), facts/scandals (T4, T5), storylets + queue (T7), minimal economy (T6), headless tests (all, T11), debug UI (T12 mockup → build after approval).
- Deferred on purpose: individual legislators and votes (phase 3), elections and polls (phase 4), nations and diplomacy (phase 4), legacy/survival scoring (phase 4), the UK/BD packs (after the US). The types leave room for them: `Chamber.byParty` now, member lists later.
