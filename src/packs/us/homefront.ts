/** The states and the numbers people feel: first-pass figures for late 2026. */
import type { Metrics } from '../../engine/types';

/** Petrol about $3.10 a gallon, violent crime about 380 per 100,000, border encounters about 60,000 a month, 8% uninsured, about 4.8 billion tonnes of CO2. */
export const US_METRICS: Metrics = { petrol: 3.1, crime: 380, crossings: 60, uninsured: 8, emissions: 4800 };

export const US_HAZARD_STATES: Record<string, string[]> = {
  hurricane: ['FL', 'LA', 'TX', 'NC', 'SC', 'GA', 'MS', 'AL'],
  wildfire: ['CA', 'OR', 'WA', 'CO', 'MT', 'ID', 'AZ', 'NM'],
  flood: ['IA', 'MO', 'KY', 'TN', 'LA', 'NE', 'WV', 'PA'],
  tornado: ['OK', 'KS', 'NE', 'TX', 'MO', 'AL', 'MS', 'AR'],
  heat: ['AZ', 'NV', 'TX', 'CA', 'NM'],
  grid: ['TX', 'MI', 'OK', 'LA'],
  earthquake: ['CA', 'WA', 'OR', 'AK', 'UT'],
};

export const US_STATE_LAWS: { right: { text: string; issue: string }[]; left: { text: string; issue: string }[] } = {
  right: [
    { text: 'a six-week abortion ban', issue: 'abortion' },
    { text: 'a law letting state police arrest people for crossing the border', issue: 'immigration' },
    { text: 'permitless carry for handguns', issue: 'crime' },
    { text: 'a ban on state pension funds weighing climate risk', issue: 'climate' },
    { text: 'universal school vouchers', issue: 'economy' },
    { text: 'a cut to the state income tax to zero over ten years', issue: 'economy' },
  ],
  left: [
    { text: 'abortion rights into the state constitution', issue: 'abortion' },
    { text: 'a $20 state minimum wage', issue: 'prices' },
    { text: 'a ban on new gas boilers from 2030', issue: 'climate' },
    { text: 'a public health insurance option for the state', issue: 'healthcare' },
    { text: 'a sanctuary law limiting police cooperation with immigration agents', issue: 'immigration' },
    { text: 'rent caps for the largest landlords', issue: 'prices' },
  ],
};
