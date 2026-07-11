// Extracts every t('…') key from client/src and diffs against the Spanish
// dictionary. Run: node scripts/check-i18n.mjs [--json]
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'client', 'src');

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* walk(p);
    else if (/\.(ts|tsx)$/.test(name) && !name.startsWith('i18n')) yield p;
  }
}

const keys = new Set();
// t('…') / t("…") with escaped quotes supported
const re = /\bt\(\s*(?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)")/g;
for (const file of walk(root)) {
  const src = readFileSync(file, 'utf8');
  for (const m of src.matchAll(re)) {
    const raw = m[1] ?? m[2];
    keys.add(raw.replace(/\\'/g, "'").replace(/\\"/g, '"').replace(/\\n/g, '\n'));
  }
}

const { es } = await import(pathToFileURL(join(root, 'i18n.es.ts')).href.replace(/\.ts$/, '.ts'))
  .catch(() => ({ es: null }));

// Fallback: parse the dictionary file textually (works without a TS loader).
let dictKeys;
if (es) {
  dictKeys = new Set(Object.keys(es));
} else {
  const dictSrc = readFileSync(join(root, 'i18n.es.ts'), 'utf8');
  dictKeys = new Set(
    [...dictSrc.matchAll(/^\s*(?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)")\s*:/gm)].map((m) =>
      (m[1] ?? m[2]).replace(/\\'/g, "'").replace(/\\"/g, '"')
    )
  );
}

const missing = [...keys].filter((k) => !dictKeys.has(k)).sort();
const unused = [...dictKeys].filter((k) => !keys.has(k)).sort();

if (process.argv.includes('--json')) {
  console.log(JSON.stringify({ missing, unused, total: keys.size }, null, 2));
} else {
  console.log(`${keys.size} keys in source · ${dictKeys.size} in es dictionary`);
  if (missing.length) {
    console.log(`\nMISSING from es (${missing.length}):`);
    for (const k of missing) console.log(`  ${JSON.stringify(k)}`);
  }
  if (unused.length) {
    console.log(`\nUNUSED in es (${unused.length}):`);
    for (const k of unused) console.log(`  ${JSON.stringify(k)}`);
  }
  if (!missing.length && !unused.length) console.log('✓ dictionary is complete and clean');
}
process.exit(missing.length ? 1 : 0);
