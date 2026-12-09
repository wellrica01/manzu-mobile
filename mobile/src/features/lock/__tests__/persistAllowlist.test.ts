import { readdirSync, readFileSync, statSync } from 'fs';
import { join, relative, resolve } from 'path';

// P-14: the query cache is an ALLOWLIST. Only queries that say `persist: true` reach AsyncStorage.
// This test fails if someone opts a sensitive query in, or flips the default back to a denylist.
const SRC = resolve(__dirname, '../../..');

const ALLOWED_PERSIST_TRUE = new Set(['features/payouts/hooks.ts', 'features/profile/hooks.ts']);

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (name === '__tests__' || name === 'node_modules') continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (/\.(ts|tsx)$/.test(name)) out.push(full);
  }
  return out;
}

describe('query cache allowlist', () => {
  it('persists only queries that opt in', () => {
    const src = readFileSync(join(SRC, 'api/queryClient.ts'), 'utf8');
    expect(src).toContain('query.meta?.persist === true');
    expect(src).not.toContain('persist !== false');
    expect(src).toContain("buster: 'v2'");
  });

  it('only the banks list and operating hours opt in', () => {
    const optedIn = walk(SRC)
      .filter((f) => /persist:\s*true/.test(readFileSync(f, 'utf8')))
      .map((f) => relative(SRC, f).split('\\').join('/'))
      .filter((f) => f !== 'api/queryClient.ts');
    expect(new Set(optedIn)).toEqual(ALLOWED_PERSIST_TRUE);
  });
});
