/**
 * American voters by bloc and by issue. Shares are approximate fractions of
 * the electorate in each state (blocs overlap: a rural evangelical union
 * household counts three times), first-pass figures to be verified in the
 * content pass. baseRight is the bloc's Republican share of the two-party
 * vote in an even year.
 */
import type { BlocDef, IssueDef } from '../../engine/pack';

export const US_ISSUES: IssueDef[] = [
  { id: 'prices', label: 'Prices and the cost of living', baseline: 70, owner: 0.1 },
  { id: 'economy', label: 'Jobs and the economy', baseline: 60, owner: 0.1 },
  { id: 'immigration', label: 'Immigration and the border', baseline: 55, owner: 0.35 },
  { id: 'healthcare', label: 'Healthcare', baseline: 45, owner: -0.3 },
  { id: 'crime', label: 'Crime and public safety', baseline: 40, owner: 0.25 },
  { id: 'abortion', label: 'Abortion', baseline: 35, owner: -0.25 },
  { id: 'democracy', label: 'Democracy and corruption', baseline: 35, owner: 0 },
  { id: 'climate', label: 'Climate and energy', baseline: 30, owner: -0.35 },
  { id: 'foreign', label: 'War and foreign policy', baseline: 25, owner: 0.1 },
];

type Table = Record<string, number>;

/** Writes a state table from compact "AL .35 MS .33" text. */
function t(text: string): Table {
  const out: Table = {};
  const parts = text.trim().split(/\s+/);
  for (let i = 0; i + 1 < parts.length; i += 2) out[parts[i]!] = Number(parts[i + 1]);
  return out;
}

export const US_BLOCS: BlocDef[] = [
  {
    id: 'suburbanWomen',
    label: 'Suburban women',
    share: 0.25,
    baseRight: 46,
    states: t(`NJ .33 MD .32 CT .32 MA .3 VA .31 GA .29 AZ .29 PA .28 CO .29 IL .28 MN .28 NH .29 DE .29 CA .27 WA .27 TX .26 FL .26
      MI .27 WI .26 NC .26 OH .26 NV .27 WY .14 MT .15 SD .14 ND .14 VT .12 WV .13 ME .16 AK .17 MS .17 AR .17 ID .19 NM .2 DC .08
      HI .2 KY .2 IA .19 NE .21 OK .21 AL .2 LA .21`),
    care: { prices: 1.3, economy: 1, healthcare: 1.3, abortion: 1.5, crime: 0.9, democracy: 1.1, climate: 0.8, immigration: 0.8, foreign: 0.6 },
    owner: { abortion: -0.5, crime: 0.1 },
  },
  {
    id: 'young',
    label: 'Voters under thirty',
    share: 0.15,
    baseRight: 41,
    states: t(`UT .22 AK .19 DC .24 MA .17 CO .17 TX .17 CA .17 ND .18 ID .17 NE .16 ME .11 FL .12 WV .11 VT .12 NH .13 DE .13 PA .13 MT .13 AZ .14 HI .14`),
    care: { prices: 1.4, economy: 1, climate: 1.6, abortion: 1.2, democracy: 1, healthcare: 0.8, immigration: 0.6, crime: 0.5, foreign: 0.7 },
    owner: { immigration: -0.2, crime: 0, climate: -0.5 },
  },
  {
    id: 'latino',
    label: 'Latino voters',
    share: 0.12,
    baseRight: 44,
    states: t(`NM .38 CA .27 TX .27 AZ .22 NV .21 FL .19 CO .15 NJ .14 NY .13 IL .11 CT .11 RI .1 UT .08 WA .08 OR .08 KS .07 ID .08 NE .07
      GA .05 NC .04 PA .05 MA .07 OK .06 VA .06 DC .08 HI .1 WV .01 ME .01 VT .02 MS .02 KY .02 ND .02 MT .03 SD .02 AL .02 LA .03 NH .03
      AR .04 IA .03 TN .03 MO .03 OH .03 WI .04 MI .04 MN .03 IN .04 SC .03 WY .07 AK .05 DE .05 MD .06`),
    care: { prices: 1.5, economy: 1.4, healthcare: 1.2, immigration: 0.9, crime: 0.9, abortion: 0.6, climate: 0.6, democracy: 0.7, foreign: 0.5 },
    owner: { immigration: -0.1 },
  },
  {
    id: 'black',
    label: 'Black voters',
    share: 0.12,
    baseRight: 14,
    states: t(`MS .36 LA .3 GA .31 MD .3 AL .26 SC .26 DE .21 NC .21 VA .19 TN .16 NY .15 FL .13 IL .14 MI .14 OH .12 NJ .13 AR .14 TX .12
      MO .11 PA .1 CT .1 IN .09 KY .08 WI .06 NV .09 DC .45 MA .07 MN .06 OK .07 KS .06 CA .06 CO .04 AZ .04 WA .04 RI .06 NE .05 IA .03
      NM .02 OR .02 AK .03 HI .02 UT .01 ID .01 MT .01 WY .01 ND .03 SD .02 NH .02 VT .01 ME .01 WV .04`),
    care: { economy: 1.3, healthcare: 1.3, democracy: 1.3, crime: 1, prices: 1.2, abortion: 0.8, climate: 0.6, immigration: 0.4, foreign: 0.5 },
    owner: { crime: -0.3, immigration: -0.3, democracy: -0.5 },
  },
  {
    id: 'rural',
    label: 'Rural voters',
    share: 0.19,
    baseRight: 66,
    states: t(`VT .45 ME .42 WV .45 MS .45 MT .42 SD .4 AR .38 KY .38 ND .36 AL .36 IA .34 NH .36 WY .38 AK .3 NC .3 TN .3 SC .3 OK .3
      IN .26 MO .28 WI .28 NE .27 KS .25 ID .28 LA .26 GA .22 MI .22 OH .21 PA .2 MN .24 VA .22 OR .17 NM .21 TX .14 WA .14 CO .13 FL .08
      AZ .09 CA .05 NJ .05 NV .06 MA .07 RI .08 CT .1 IL .11 MD .12 NY .11 UT .09 DE .15 HI .08 DC 0`),
    care: { prices: 1.4, economy: 1.2, immigration: 1.4, crime: 1, abortion: 1, healthcare: 0.9, climate: 0.4, democracy: 0.7, foreign: 0.7 },
    owner: { climate: 0.3, abortion: 0.4, healthcare: 0, democracy: 0.2 },
  },
  {
    id: 'evangelical',
    label: 'Evangelical Christians',
    share: 0.15,
    baseRight: 80,
    states: t(`AL .35 MS .33 TN .33 AR .33 OK .32 KY .3 WV .28 SC .28 GA .24 NC .24 LA .22 MO .23 IN .21 TX .2 KS .2 VA .17 OH .17 SD .18
      NE .16 IA .16 ND .14 FL .14 MI .15 ID .16 MT .15 WY .15 PA .13 WI .12 MN .12 CO .13 AZ .13 OR .12 WA .11 NM .1 NV .1 CA .07 IL .1
      UT .06 NY .06 NJ .06 CT .06 MA .04 RI .05 VT .07 NH .09 ME .09 MD .09 DE .1 HI .07 AK .14 DC .02`),
    care: { abortion: 1.8, immigration: 1.2, crime: 1.1, economy: 1, prices: 1, democracy: 0.6, healthcare: 0.6, climate: 0.3, foreign: 0.8 },
    owner: { abortion: 0.7, healthcare: 0, climate: 0.2, democracy: 0.2 },
  },
  {
    id: 'union',
    label: 'Union households',
    share: 0.16,
    baseRight: 46,
    states: t(`HI .28 NY .26 AK .22 WA .22 CA .21 NJ .2 IL .2 MI .21 MN .19 OR .19 NV .17 PA .17 OH .17 WI .14 CT .18 MA .17 RI .19 IN .12
      MO .12 MD .15 DE .13 WV .15 ME .14 MT .14 IA .12 KY .11 CO .11 NM .1 VT .14 NH .11 AZ .07 KS .09 NE .09 OK .07 WY .09 ID .07 AL .09
      MS .07 LA .06 GA .07 FL .07 TX .07 VA .07 TN .07 UT .07 AR .06 SD .06 NC .05 SC .04 ND .08 DC .12`),
    care: { economy: 1.6, prices: 1.3, healthcare: 1.1, immigration: 0.9, democracy: 0.8, climate: 0.6, crime: 0.8, abortion: 0.6, foreign: 0.6 },
    owner: { economy: -0.05, immigration: 0.2 },
  },
  {
    id: 'seniors',
    label: 'Seniors',
    share: 0.27,
    baseRight: 54,
    states: t(`FL .34 ME .33 WV .32 VT .31 NH .31 DE .32 MT .31 PA .3 HI .31 AZ .3 SC .3 NM .29 OR .29 CT .29 RI .29 MI .29 WI .29 OH .29
      IA .29 AL .28 MO .28 MA .28 NJ .27 NY .27 KY .28 AR .29 MN .27 ND .26 SD .28 WY .28 ID .27 TN .27 NC .27 LA .26 MS .27 KS .26 IN .26
      VA .25 NV .27 WA .26 IL .25 MD .25 OK .26 NE .26 GA .23 CO .24 CA .24 TX .22 UT .19 AK .22 DC .17`),
    care: { healthcare: 1.5, prices: 1.3, economy: 1.1, democracy: 1.1, crime: 1, immigration: 1, foreign: 1, abortion: 0.7, climate: 0.6 },
    owner: { healthcare: -0.2 },
  },
];

/** Which issue each kind of crisis drags onto the front page. */
export const US_CRISIS_ISSUES: Record<string, string> = {
  hurricane: 'climate',
  wildfire: 'climate',
  heat: 'climate',
  flood: 'climate',
  grid: 'climate',
  tornado: 'climate',
  outbreak: 'healthcare',
  finance: 'economy',
  cyber: 'foreign',
  standoff: 'foreign',
  war: 'foreign',
  default: 'economy',
};
