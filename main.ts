// Starlight Cartographer — the hand-in step for the make.fun bounty.
//
// Running `node main.ts` stages a clean copy of the game and its
// screenshots into the output folder, then asks the kit's buildDossier
// to describe that staged copy in dossier.json. The dossier is built
// from the staged files, never from the working tree, so what the
// scorer sees is exactly what this script wrote.
//
//   MAKEFUN_OUTPUT_DIR=/tmp/out node main.ts
//
// With the variable unset the output goes to /output. Plain Node
// standard library only; no network, no extra packages, and the same
// input always produces the same dossier bytes.

import { copyFileSync, existsSync, lstatSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

/** The folder this script lives in — the repository root. */
const REPO_DIR = dirname(fileURLToPath(import.meta.url));

/** Where the entry is staged: the env var wins, /output is the fallback. */
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR || '/output';

/** The bounty's dossier limits, matching its gate. */
const DOSSIER_LIMITS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** The entries this script owns inside the output folder. */
const OWNED_ENTRIES = ['game', 'screenshots', 'dossier.json'];

/**
 * Copy a directory tree file by file, recreating the folders as we go.
 * Entries are visited in sorted order so the staging is stable, and
 * anything that is neither a plain file nor a directory stops the run
 * rather than being silently skipped.
 */
function mirrorTree(sourceDir: string, targetDir: string): void {
  mkdirSync(targetDir, { recursive: true });
  const names = readdirSync(sourceDir).sort();
  for (const name of names) {
    const from = join(sourceDir, name);
    const to = join(targetDir, name);
    const info = lstatSync(from);
    if (info.isDirectory()) {
      mirrorTree(from, to);
    } else if (info.isFile()) {
      copyFileSync(from, to);
    } else {
      throw new Error(`cannot stage ${from}: not a plain file or directory`);
    }
  }
}

/** Drop whatever a previous run left behind in the entries we own. */
function clearStaleOutput(): void {
  mkdirSync(OUTPUT_DIR, { recursive: true });
  for (const entry of OWNED_ENTRIES) {
    const target = join(OUTPUT_DIR, entry);
    if (existsSync(target)) rmSync(target, { recursive: true, force: true });
  }
}

/** Stage the game, stage the screenshots, then write the dossier. */
function handIn(): void {
  clearStaleOutput();
  mirrorTree(join(REPO_DIR, 'game'), join(OUTPUT_DIR, 'game'));
  mirrorTree(join(REPO_DIR, 'screenshots'), join(OUTPUT_DIR, 'screenshots'));
  const dossier = buildDossier(OUTPUT_DIR, DOSSIER_LIMITS);
  const dossierPath = join(OUTPUT_DIR, 'dossier.json');
  writeFileSync(dossierPath, dossier);
  console.log(`wrote ${dossierPath} (${dossier.length} bytes)`);
}

handIn();
