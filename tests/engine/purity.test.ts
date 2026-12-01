import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

const FORBIDDEN =
  /from ['"](react|react-dom|three|idb-keyval|@react-three\/[\w-]+|globe\.gl)['"]|\.\.\/persist|\bdocument\.|\bwindow\.|Math\.random|Date\.now|new Date\(\)/;

describe('engine purity', () => {
  it('engine never touches UI, browser storage, wall clock or Math.random', () => {
    const offenders = walk('src/engine').filter((f) => FORBIDDEN.test(readFileSync(f, 'utf8')));
    expect(offenders).toEqual([]);
  });
});
