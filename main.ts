// main.ts — hand-in builder: copies game/ and screenshots/ to the output
// directory and writes dossier.json via the vendored make.fun dossier builder.
// Deterministic: sorted traversal, no timestamps, same bytes on every run.
import { cpSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildDossier } from './vendor/makefun-game.ts';

const outDir = process.argv[2] ?? '/output';
const here = new URL('.', import.meta.url).pathname;

function copyTree(src: string, dst: string): number {
  mkdirSync(dst, { recursive: true });
  let files = 0;
  const entries = readdirSync(src, { withFileTypes: true })
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  for (const entry of entries) {
    const from = join(src, entry.name);
    const to = join(dst, entry.name);
    if (entry.isDirectory()) {
      files += copyTree(from, to);
    } else if (entry.isFile()) {
      cpSync(from, to);
      files += 1;
    }
  }
  return files;
}

mkdirSync(outDir, { recursive: true });
const gameFiles = copyTree(join(here, 'game'), join(outDir, 'game'));
const shotFiles = copyTree(join(here, 'screenshots'), join(outDir, 'screenshots'));
if (shotFiles < 3 || shotFiles > 4) {
  throw new Error(`hand-in needs 3 or 4 screenshots, found ${shotFiles}`);
}

const dossier = buildDossier(here, {
  text_max_bytes: 1572864,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
writeFileSync(join(outDir, 'dossier.json'), dossier);

console.log(`tidebell-harbor hand-in: ${gameFiles} game files, ${shotFiles} screenshots, dossier ${dossier.length} bytes -> ${outDir}`);
