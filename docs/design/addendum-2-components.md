# Addendum 2: Components and depth (US first)

Date: 2026-12-01 · Requested by the author: "components and details first", before any new country. Amends `roadmap.md` milestone 2.

Countries queued after this addendum: United Kingdom, Bangladesh, India (author). Suggested next: Canada, Germany, France, Brazil, Pakistan, Israel, Japan, South Africa.

## 1. The 535

Every seat holds a lightweight **Member**, stored in `legislature.members` (not a full character, to keep state small): `{ id, name, chamber, state, district, party, faction, ideology, loyalty, rebel, ambition, seniority, grudge (−1..1 toward the player), donors: companyIds/groupIds, safe (seat margin), upYear }`.

- House seats follow the 2020 apportionment by state; the Senate has two per state, split across classes 1–3.
- **Vote** for each member: `sigmoid(7·(alignment − 0.6) + party loyalty ± 1.2 + whip·0.35 (own party) + deal·0.6 (if targeted) + constituency (state lean vs bill ideology) + donor pull + grudge·1.0 − rebel·0.5)`. Bloc tallies are replaced; the vote record lists every member.
- **Actions:** whip a specific member, offer a member a deal (district project, committee seat), primary-threaten a rebel (dark-ish: grudge), campaign for or against a member at home.
- **Elections** replace members who lose; retirements happen at random, likelier with age and seniority. Notables among the members can become full characters (rivals).

## 2. Finances

`budget`: revenue lines (income tax, corporate tax, payroll, tariffs, other) and spending lines (defence, Social Security, Medicare/Medicaid, interest, discretionary by agency), all in $bn a year. The deficit is spending minus revenue and feeds the debt; the old `baseDeficit` becomes derived.

- **Annual budget** (spring): the player proposes changes per line (head of government) or a counter-budget (opposition); it passes through Congress as a bill.
- **The Fed**: an independent chair (character) sets the policy rate monthly from inflation and unemployment. The player can lean on the chair (dark if it works: a fact). Rates feed growth, inflation and the interest line.
- **Debt ceiling**: a hard limit; approaching it opens a crisis with default risk (market crash) unless Congress raises it.
- **Indicators**: a stock index (from company values), the 10-year yield, consumer confidence. Shown on the figures slip.

## 3. Law and administration

`agencies`: Justice, FBI, CIA, IRS, Homeland Security, Defense, State, Treasury, the Fed, EPA. Each: `{ headId, competence, independence, morale, budget line, politicised }`.

- **Appointments** need Senate confirmation (a member-level vote); recess or acting appointments are possible at a cost.
- **Firings** of independent heads (FBI, Fed, inspectors general) cause controversy and leave facts.
- **Directing agencies**: order an investigation of a rival (dark: fact, and the agency's independence decides whether it leaks or refuses), IRS audits of enemies (dark), purge an agency (morale crash).
- **Courts**: Supreme Court justices as characters; vacancies arise from age or death; nominations go through the Senate. Major laws and orders can be challenged; the Court's balance decides rulings.
- **Pardons**: allies, donors, yourself (dark; controversy). **Special counsels**: when a scandal reaches investigation, the Attorney General decides; firing one is a scandal of its own.

## 4. Business and influence

- More companies across sectors: banks, pharma, defence contractors, autos, airlines, oil majors, social media, retail, agriculture, sports and entertainment.
- **Lobbying**: companies and groups fund members who vote their way; a member's donors pull their vote on bills touching that sector.
- **Business events**: mergers awaiting antitrust approval, plant closures and openings in specific states (state swing, local storylets), CEO scandals, bailout requests.
- **Dark money**: untraceable funding for campaigns; a fact if it surfaces.

## 5. Sports and celebrity

Fictional leagues (Pro Football League, Continental Basketball League, American Baseball Association, the national soccer team), fictional franchises in real cities, and athlete analogues: the record-chasing quarterback, the basketball king who founded a school, the champion fighter with a whiskey brand, the gymnast who walked away, the soccer star of the national team. Team owners are tycoons.

- **Events**: the championship game, the 2028 Los Angeles Olympics (real event; host-nation pride and security), the World Series.
- **Controversies**: protests during the anthem, White House visit snubs, endorsements, stadium subsidies, betting legalisation, doping, a franchise threatening to leave a city.
- Celebrity endorsements in campaigns raise turnout among their fans in specific states.

## 6. Controversies

Culture-war flashpoints as storylets that cross systems: book bans, a viral police video, a campus protest, a flag burning, a bakery case at the Court, a celebrity's comments, a corporate boycott. Each has sides, groups, outlets and members that react.

## Build order

1. Members (votes, actions, elections) · 2. Budget, Fed, debt ceiling, indicators · 3. Agencies, confirmations, courts, pardons, investigations · 4. Sectors, lobbying, business events · 5. Sports, athletes, Olympics, celebrities · 6. Controversy storylets · 7. A Treasury room, an Agencies room, member lists in Congress, a Society room for sports and culture.
