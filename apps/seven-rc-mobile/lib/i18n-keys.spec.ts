import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { sevenRcResources } from '@17suit/module-seven-reservations-club/i18n';
import { describe, expect, it } from 'vitest';

const APP_ROOT = new URL('../', import.meta.url).pathname;
const SOURCE_DIRS = ['app', 'components', 'lib'];

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    if (name === 'node_modules' || name.startsWith('.') || name === '__tests__') return [];
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(name) && !/\.spec\./.test(name) ? [path] : [];
  });
}

/**
 * Static keys: `t('a.b')` calls and `titleKey` / `labelKey` style constants read the
 * `mobile` catalog; `tv('a.b')` reads the shared `venue` catalog (owner wizard).
 */
function usedKeys(fn: 't' | 'tv' = 't'): Map<string, string> {
  const used = new Map<string, string>();
  for (const dir of SOURCE_DIRS) {
    for (const file of sourceFiles(join(APP_ROOT, dir))) {
      const source = readFileSync(file, 'utf8');
      const patterns =
        fn === 'tv'
          ? [/\btv\(\s*['"`]([A-Za-z0-9_.]+)['"`]/g]
          : [/\bt\(\s*['"`]([A-Za-z0-9_.]+)['"`]/g, /\b[A-Za-z]*Key:\s*['"]([A-Za-z0-9_.]+)['"]/g];
      for (const pattern of patterns) {
        for (const match of source.matchAll(pattern)) {
          const key = match[1];
          if (key && !used.has(key)) used.set(key, file.replace(APP_ROOT, ''));
        }
      }
    }
  }
  return used;
}

function flatten(node: object, prefix = ''): Set<string> {
  const keys = new Set<string>();
  for (const [name, value] of Object.entries(node) as [string, unknown][]) {
    const path = prefix ? `${prefix}.${name}` : name;
    if (value && typeof value === 'object') {
      flatten(value, path).forEach((key) => keys.add(key));
    } else {
      keys.add(path);
    }
  }
  return keys;
}

/** A key exists when defined directly or through its plural forms (`_one`, `_other`). */
function missingIn(catalog: Set<string>, used: Map<string, string>): string[] {
  return [...used]
    .filter(([key]) => !catalog.has(key) && ![...catalog].some((c) => c.startsWith(`${key}_`)))
    .map(([key, file]) => `${key} (${file})`);
}

describe('mobile i18n catalog', () => {
  const used = usedKeys();

  it('finds the keys the screens ask for', () => {
    expect(used.size).toBeGreaterThan(300);
  });

  it.each(['en', 'es'] as const)('defines every key the app uses in `%s`', (locale) => {
    const catalog = flatten(sevenRcResources[locale].mobile);
    expect(missingIn(catalog, used)).toEqual([]);
  });

  it.each(['en', 'es'] as const)('defines every `venue` key the app uses in `%s`', (locale) => {
    const venueUsed = usedKeys('tv');
    expect(venueUsed.size).toBeGreaterThan(20);
    expect(missingIn(flatten(sevenRcResources[locale].venue), venueUsed)).toEqual([]);
  });
});
