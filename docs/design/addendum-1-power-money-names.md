# Addendum 1: Money, regimes and names

Date: 2026-12-01 · Status: requested by the author during phase 1 · Amends `design.md` §4, §6.6, §7, §8

## 1. Real names: parody analogues plus a private name file

**Why not real names in the shipped game.** Copyright doesn't protect names. The real exposure is **defamation, false light and right of publicity**: a real, living person shown taking bribes or ordering killings. On top of that comes **trademark** for real company names and logos. All of that bites once the game is published, and a public Vercel URL is publication. Real *party* names stay (decided in §4). They are institutions, and every party runs on the same rules.

**What we do instead.**

1. **Parody analogues in the shipped game.** Tycoons, media barons and politicians are fictional characters you can recognise from their *role, bio, company and behaviour*: the richest man alive with rockets, electric cars and a social network; the leather-jacketed king of AI chips; the media baron whose papers make and break prime ministers. Each gets their own name, never a near-spelling of the real one. Companies get invented names in the same spirit. This is the long tradition of satire (*Spitting Image*, *House of Cards*, *GTA*).
2. **A private name file.** Any character, company, outlet or party *display name* can be overridden from a local JSON file (`{ "id": "New name" }`) imported on the New Game screen. It is stored only in the player's browser save, never committed and never deployed. The engine applies it generically and knows nothing about who it names. The repo does not ship a real-name file.
3. **Balance.** Analogues are drawn across the spectrum (left and right donors, left and right media), and none of them is a hero or a villain by design. Their traits and goals decide what they do in a run. Antisemitic and other conspiracy tropes (the hidden financier pulling every string) are off-limits.

## 2. Tycoons and companies

- **Company** (in state): `{ id, name, sector, ownerId, value ($bn), lean, status: 'private' | 'nationalised', outletIds }`. Sectors: tech, chips, ai, energy, finance, media, defence, retail, crypto.
- **Tycoons** are characters of kind `tycoon` and hold the ledger like anyone else. Their goals are `profit` or `influence`. Every month each tycoon acts on their opinion of the player:
  - **warm** (opinion > 0.3): donates (PC +1 to +3, scaled by company value) and their outlets soften coverage;
  - **hostile** (opinion < −0.3): their outlets go after you (approval drifts down), and they fund your rivals (rival plotting speeds up);
  - **frightened** (authoritarian regime): capital flight (a growth shock policy), and they may back a coup or a revolution.
- Company value moves monthly with GDP growth and its sector's mood. The sum of tycoon opinion × wealth gives the **elites** power base.
- **Player actions:** `courtTycoon` (dinner, a favour), `regulate` (antitrust: value −10%, populist approval +1, tycoon insulted), `nationalise` (dark: the treasury gains, the owner remembers `betrayed`, every other tycoon is `threatened`, growth suffers for a year, the foreign base drops).

## 3. Power bases and regimes

**Power bases** (0–100, in state): `army`, `police`, `elites`, `street`, `foreign`. Each one is *their disposition toward the player*. As head of government, army 80 means the generals obey you. In opposition, army 80 means officers who would refuse to fire on your crowds. `street` is your ability to mobilise. Each base drifts monthly toward a baseline set by stability, approval and regime type.

**Regime** (in state): `type: 'democracy' | 'emergency' | 'dictatorship' | 'junta' | 'revolutionary'`, plus `pressFreedom`, `judicialIndependence`, `electionsSuspended`, `since`.

### Head of government: the slide into dictatorship (all dark)

| Step | Requires | Effect |
|---|---|---|
| `declareEmergency` | democracy, army ≥ 50 | regime → emergency; press freedom −30; stability +10 now; foreign −20; elites −10 |
| `shutOutlet` | emergency+ | the outlet is banned; press freedom −15; its owner remembers `betrayed` |
| `purgeCourts` | emergency+ | judicial independence −40; facts with witnesses |
| `suspendElections` | emergency | elections suspended; foreign −25; if army < 60, coup risk spikes |
| `proclaimRule` | emergency, elections suspended, judiciary < 40, army ≥ 60 | regime → dictatorship. Party removal and term limits no longer end the run. Coups and revolutions do. |

Every step works now (stability, security) and costs later: sanctions, capital flight, a growing street, officers who start counting.

### Opposition: the street and the barracks

| Step | Requires | Effect |
|---|---|---|
| `organiseRally` | — | street +5 (+2 more under a dictatorship: anger is fuel) |
| `buildNetwork` (dark) | — | street +3; a low-severity fact |
| `courtOfficers` (dark) | — | army +6; a severe sedition fact known by an officer |
| `generalStrike` | street ≥ 40 | stability −10, a growth shock, street +5 |
| `launchUprising` (dark) | street ≥ 50 | the revolution, resolved at once (below) |

**Uprising resolution:** `p = clamp(0.03, 0.9, (0.5·street + 0.4·army + 0.1·elites + 0.3·(100 − stability) − 0.3·police) / 100)`. Success: your party takes power, you become `head`, the regime becomes `revolutionary`, the old head is detained, foreign −20. Failure: with probability 0.5 you are arrested (run ends `crushed`), otherwise you go into exile (run ends `exiled`). Either way your party is purged (faction moods −0.5).

### Coups and revolutions against the player (monthly)

- **Coup against a head:** when the regime is not a democracy, or stability < 30, `p = max(0, (50 − army) / 100) · 0.15`. Success ends the run `deposed`.
- **Coup while you're in opposition:** the same roll against the AI government. On success the regime becomes `junta`, and you remain the opposition under military rule.
- **Revolution against a dictator:** `p = max(0, (40 − stability) / 100) · 0.1 · (1 + (100 − police) / 100)`. Ends the run `overthrown`.

### Endings

New run-end reasons: `deposed`, `overthrown`, `crushed`, `exiled`. Legacy (phase 4) treats a dictatorship as a verdict of its own ("Tyrant"), however long it lasted.

## 4. Build placement

All of this is engine core, so it lands in phase 1 as Tasks 13–16, and the debug console mockup becomes Task 17. Present Day facts stay untouched.
