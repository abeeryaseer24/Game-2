/**
 * Power bases and regime type. See docs/design/addendum-1-power-money-names.md §3.
 */
import type { PowerBases, Regime } from './types';

export const DEFAULT_POWER_BASES: PowerBases = { army: 60, police: 60, elites: 50, street: 20, foreign: 60 };

export function defaultRegime(day = 0, pressFreedom = 80, judicialIndependence = 80): Regime {
  return { type: 'democracy', since: day, pressFreedom, judicialIndependence, electionsSuspended: false };
}
