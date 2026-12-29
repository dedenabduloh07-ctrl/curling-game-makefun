// Granite & Glass — Curling Club: hand-in program (Node 22, standard library only).
// Copies this repository's game/ and screenshots/ into the output directory
// (/output in the grader, $MAKEFUN_OUTPUT_DIR locally) and writes dossier.json
// with the vendored make.fun library, exactly as the kit requires. The game
// itself is plain static files under game/ and loads nothing from the network.
//
// Local run:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps, so a local run refuses the same entries the gate would.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyIntoOutput(name: string): void {
  const from = join(repoRoot, name);
  if (existsSync(from)) cpSync(from, join(outputDir, name), { recursive: true });
}

mkdirSync(outputDir, { recursive: true });
copyIntoOutput('game');
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
copyIntoOutput('screenshots');

try {
  writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, caps));
  console.log('dossier.json written to', outputDir);
} catch (err) {
  if (err instanceof DossierError) {
    console.error('buildDossier refused this entry:', err.message);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
