/** A stylised photo-booth silhouette, varied by character id. Real portraits can replace it later. */
import type { Character } from '../engine';

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

const HAIR = [
  'M36 44c2-14 12-19 20-19 12 0 20 8 20 19-6-5-13-7-20-7-8 0-14 3-20 7z',
  'M33 50c0-18 10-26 22-26s22 8 22 26c-3-9-10-14-22-14s-19 5-22 14z',
  'M34 46c1-15 10-22 21-22 13 0 22 9 21 24l-4-10c-6 2-22 2-34 0z',
  'M31 62c-2-24 8-38 24-38s26 14 24 38c-2-14-8-24-24-24S33 48 31 62z',
  'M38 40c4-9 10-12 17-12 9 0 15 4 17 12-5-3-11-4-17-4s-12 1-17 4z',
];

export function Portrait({ c, colour }: { c: Character; colour?: string | undefined }) {
  const h = hash(c.id);
  const hair = HAIR[h % HAIR.length]!;
  const tone = ['#8c8270', '#7d705d', '#9a8e7a', '#6f6352'][(h >> 3) % 4]!;
  const dark = ['#5f574a', '#3e372e', '#7a6e5c', '#2e2924'][(h >> 5) % 4]!;
  const shoulders = 40 + ((h >> 7) % 8);
  return (
    <svg className="portrait" viewBox="0 0 110 138" role="img" aria-label={`Portrait of ${c.name}`}>
      <rect width="110" height="138" fill="#cfc5ad" />
      <ellipse cx="55" cy="54" rx="20" ry="24" fill={tone} />
      <path d={`M${55 - shoulders} 138c4-30 20-42 ${shoulders}-42s${shoulders - 4} 12 ${shoulders} 42z`} fill={tone} />
      <path d={hair} fill={dark} />
      {colour && <path d="M52 96l3 26 3-26z" fill={colour} opacity="0.75" />}
    </svg>
  );
}
