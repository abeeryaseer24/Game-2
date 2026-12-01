/**
 * The United States as it is: real state outlines (US Census geometry via
 * us-atlas, Albers projection with Alaska and Hawaii inset). Small north-
 * eastern states get labelled keys beside the map; the Maine and Nebraska
 * districts appear as markers on their states.
 */
import { geoPath } from 'd3-geo';
import { useMemo } from 'react';
import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import atlas from 'us-atlas/states-albers-10m.json';
import type { ElectoralUnit } from '../engine';

const FIPS: Record<string, string> = {
  '01': 'AL', '02': 'AK', '04': 'AZ', '05': 'AR', '06': 'CA', '08': 'CO', '09': 'CT', '10': 'DE', '11': 'DC', '12': 'FL',
  '13': 'GA', '15': 'HI', '16': 'ID', '17': 'IL', '18': 'IN', '19': 'IA', '20': 'KS', '21': 'KY', '22': 'LA', '23': 'ME',
  '24': 'MD', '25': 'MA', '26': 'MI', '27': 'MN', '28': 'MS', '29': 'MO', '30': 'MT', '31': 'NE', '32': 'NV', '33': 'NH',
  '34': 'NJ', '35': 'NM', '36': 'NY', '37': 'NC', '38': 'ND', '39': 'OH', '40': 'OK', '41': 'OR', '42': 'PA', '44': 'RI',
  '45': 'SC', '46': 'SD', '47': 'TN', '48': 'TX', '49': 'UT', '50': 'VT', '51': 'VA', '53': 'WA', '54': 'WV', '55': 'WI', '56': 'WY',
};

/** States too small to label on the map: keyed boxes down the right edge. */
const CALLOUTS = ['VT', 'NH', 'MA', 'RI', 'CT', 'NJ', 'DE', 'MD', 'DC'];

interface Shape {
  id: string;
  d: string;
  cx: number;
  cy: number;
}

function useShapes(): Shape[] {
  return useMemo(() => {
    const topo = atlas as unknown as Topology<{ states: GeometryCollection }>;
    const fc = feature(topo, topo.objects.states);
    const path = geoPath();
    return fc.features
      .map((f) => {
        const id = FIPS[String(f.id).padStart(2, '0')];
        if (!id) return null;
        const [cx, cy] = path.centroid(f);
        return { id, d: path(f) ?? '', cx, cy };
      })
      .filter((x): x is Shape => x !== null);
  }, []);
}

// Nudge labels where the geometric centre sits badly.
const LABEL_NUDGE: Record<string, [number, number]> = { FL: [18, 8], LA: [-12, 0], MI: [14, 22], KY: [6, 3], ID: [0, 18], CA: [-8, 0], AK: [0, 0], HI: [6, 6] };

export function UsMap({
  units,
  colourOf,
  selected,
  onSelect,
  caption,
}: {
  units: ElectoralUnit[];
  colourOf: (u: ElectoralUnit) => string;
  selected: string | null;
  onSelect: (id: string) => void;
  caption?: string;
}) {
  const shapes = useShapes();
  const byId = new Map(units.map((u) => [u.id, u]));
  const districts = units.filter((u) => u.id !== u.state);
  const evOf = (id: string) => (byId.get(id)?.ev ?? 0) + districts.filter((d) => d.state === id).reduce((a, d) => a + d.ev, 0);

  return (
    <figure className="usmap">
      <svg viewBox="0 0 1060 610" role="group" aria-label="Electoral map of the United States">
        {shapes.map((s) => {
          const u = byId.get(s.id);
          if (!u) return null;
          return (
            <path
              key={s.id}
              d={s.d}
              className={`state${selected === s.id ? ' on' : ''}`}
              fill={colourOf(u)}
              tabIndex={0}
              role="button"
              aria-label={`${u.name}, ${evOf(s.id)} electoral votes`}
              onClick={() => onSelect(s.id)}
              onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onSelect(s.id)}
            />
          );
        })}
        {/* Labels for states big enough to carry them */}
        {shapes
          .filter((s) => !CALLOUTS.includes(s.id))
          .map((s) => {
            const [dx, dy] = LABEL_NUDGE[s.id] ?? [0, 0];
            return (
              <text key={`l-${s.id}`} x={s.cx + dx} y={s.cy + dy} className="slabel" textAnchor="middle">
                <tspan>{s.id}</tspan>
                <tspan x={s.cx + dx} dy="13" className="sev">
                  {evOf(s.id)}
                </tspan>
              </text>
            );
          })}
        {/* Maine and Nebraska districts */}
        {['ME', 'NE'].map((st) => {
          const shape = shapes.find((s) => s.id === st);
          if (!shape) return null;
          return districts
            .filter((d) => d.state === st)
            .map((d, i) => (
              <rect
                key={d.id}
                x={shape.cx - 14 + i * 11 + (st === 'ME' ? 10 : 0)}
                y={shape.cy + 16}
                width="9"
                height="9"
                className={`dist${selected === d.id ? ' on' : ''}`}
                fill={colourOf(d)}
                onClick={() => onSelect(d.id)}
              >
                <title>{d.name}</title>
              </rect>
            ));
        })}
        {/* Keys for the small north-eastern states */}
        {CALLOUTS.map((id, i) => {
          const u = byId.get(id);
          const s = shapes.find((x) => x.id === id);
          if (!u || !s) return null;
          const y = 150 + i * 30;
          return (
            <g key={`c-${id}`} className={`callout${selected === id ? ' on' : ''}`} onClick={() => onSelect(id)} role="button" aria-label={`${u.name}, ${u.ev} electoral votes`}>
              <line x1={s.cx} y1={s.cy} x2={990} y2={y + 10} />
              <rect x={990} y={y} width="22" height="20" fill={colourOf(u)} />
              <text x={1018} y={y + 14} className="ckey">
                {id} {u.ev}
              </text>
            </g>
          );
        })}
      </svg>
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}
