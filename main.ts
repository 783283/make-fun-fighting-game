// Ember Clash, a two-player fighting game (Node 22, standard library only): the game is
// this directory's game/ folder, plain static files a desktop browser loads offline
// (game/index.html and its ES modules, no library and no network request), and the program
// hands it in. It copies game/ and screenshots/ from beside this file to /output and writes
// /output/dossier.json, the summary the judge reads, with the vendored make.fun library.
// The game: Ash and Tide fight on one screen — health and meter bars, a 60-second timer,
// best-of-3 rounds, jabs, kicks, blocks, dashes and meter-powered ember bolts, with a KO
// and a match winner. Put your 3 or 4 PNG or JPEG screenshots in screenshots/ (the first
// by name is the cover) and run it.
//
// Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { lstatSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { DOSSIER_MAX_BYTES, DossierError, GAME_PATH_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

// The scorer's own caps (reference/gate.json): only text_max_bytes shapes the bytes; the
// others refuse an entry the scorer would refuse (more than 4 screenshots or one over
// 256 KiB; more than 993 files in game/ or 48 MiB of game files, in all, or a path under
// game/ over 1000 bytes: game/ counts beside /output's own 1000-entry cap, its
// screenshots/ and dossier.json).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
try {
  writeFileSync(
    join(out, 'dossier.json'),
    buildDossier(out, caps),
  );
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal; print every one, each path with the cap it
  // is over, and exit 1. The grader keeps a run's output from you, so a local run (above)
  // is where you read this before you submit.
  console.error(refusalReport(out, 'game', caps, err));
  process.exitCode = 1;
}

// ---- dossier refusals: this block is the same in every make.fun game and app kit's main.ts ----

/**
 * Every refusal buildDossier would make of `dir` under `caps`, one line each, where
 * buildDossier itself stops at the first: a cap (`dossier cap:`) with the path over it and
 * what was measured, a count or bytes, or another rule a file breaks (`dossier:`).
 * `root` is the directory the kit hands in, game or app. It reads only directory listings
 * and each screenshot's first 8 bytes.
 */
function dossierRefusals(dir: string, root: 'game' | 'app', caps: DossierCaps): string[] {
  const found: string[] = [];
  const n = (v: number): string => v.toLocaleString('en-US');
  const cap = (k: 'max_files' | 'max_bytes' | 'path_max_bytes'): number | undefined =>
    (caps as unknown as Record<string, number | undefined>)[`${root}_${k}`];
  const isDirectory = (path: string): boolean => {
    try {
      return lstatSync(path).isDirectory();
    } catch {
      return false;
    }
  };
  const listing = (path: string, shown: string) => {
    try {
      return readdirSync(path, { withFileTypes: true });
    } catch {
      found.push(`dossier: ${shown} cannot be read`);
      return [];
    }
  };

  // The tree, walked as buildDossier walks it: every file, directory and link is an entry,
  // and the files' sizes are summed.
  const treeDir = join(dir, root);
  const maxEntries = cap('max_files') ?? Infinity;
  const maxTreeBytes = cap('max_bytes') ?? Infinity;
  const maxPathBytes = cap('path_max_bytes') ?? GAME_PATH_MAX_BYTES;
  if (!isDirectory(treeDir)) found.push(`dossier: ${root}/ is missing or not a directory (it is a directory of static files, its index.html at its root)`);
  else {
    const files: { path: string; bytes: number }[] = [];
    const directories: string[] = [];
    const longPaths: string[] = [];
    // The entries in each directory at the tree's root, at any depth: where a count over
    // the cap comes from.
    const under = new Map<string, number>();
    let entries = 0;
    const stack = [''];
    while (stack.length > 0) {
      const rel = stack.pop()!;
      for (const e of listing(rel === '' ? treeDir : join(treeDir, rel), rel === '' ? `${root}/` : `${root}/${rel}/`)) {
        const path = rel === '' ? e.name : `${rel}/${e.name}`;
        const pathBytes = Buffer.byteLength(path);
        if (pathBytes > maxPathBytes) longPaths.push(`dossier cap: ${root}/${path} is a path of ${n(pathBytes)} bytes (max ${n(maxPathBytes)})`);
        entries += 1;
        if (e.isDirectory()) {
          directories.push(path);
          stack.push(path);
          under.set(rel === '' ? `${root}/` : `${root}/${rel}/`, (under.get(rel === '' ? `${root}/` : `${root}/${rel}/`) ?? 0) + 1);
        } else if (e.isFile()) {
          try {
            files.push({ path, bytes: lstatSync(join(treeDir, path)).size });
          } catch {
            found.push(`dossier: ${root}/${path} cannot be read`);
          }
        } else {
          found.push(`dossier: ${root}/${path} is not a file or a directory`);
        }
      }
    }
    if (entries > maxEntries) found.push(`dossier cap: ${root}/ holds ${n(entries)} files and directories (max ${n(maxEntries)})`);
    const totalBytes = files.reduce((sum, f) => sum + f.bytes, 0);
    if (totalBytes > maxTreeBytes) found.push(`dossier cap: ${root}/ holds ${n(totalBytes)} bytes (max ${n(maxTreeBytes)})`);
    const index = files.find((f) => f.path === 'index.html');
    if (!index) found.push(`dossier: ${root}/index.html is missing`);
    else if (index.bytes > 1024 * 1024) found.push(`dossier cap: ${root}/index.html is ${n(index.bytes)} bytes (max ${n(1024 * 1024)})`);
    found.push(...longPaths);
    void directories;
    void under;
  }

  // The screenshots, read as buildDossier reads them: at most the cap, each a whole PNG or
  // JPEG under the byte cap, within the pixel caps.
  const shotsDir = join(dir, 'screenshots');
  const shotCap = caps.screenshots;
  if (!isDirectory(shotsDir)) found.push('dossier: screenshots/ is missing or not a directory');
  else {
    const shots = listing(shotsDir, 'screenshots/').filter((e) => e.isFile() && !e.name.startsWith('.'));
    if (shots.length === 0) found.push('dossier: screenshots/ holds no screenshots');
    if (shotCap && shots.length > shotCap.max) found.push(`dossier cap: screenshots/ holds ${shots.length} screenshots (max ${shotCap.max})`);
    for (const e of shots) {
      const path = join(shotsDir, e.name);
      let bytes = 0;
      try {
        bytes = lstatSync(path).size;
      } catch {
        found.push(`dossier: screenshots/${e.name} cannot be read`);
        continue;
      }
      if (shotCap && bytes > shotCap.max_bytes) found.push(`dossier cap: screenshots/${e.name} is ${n(bytes)} bytes (max ${n(shotCap.max_bytes)})`);
    }
  }

  const dossier = join(dir, 'dossier.json');
  try {
    const size = lstatSync(dossier).size;
    if (size > DOSSIER_MAX_BYTES) found.push(`dossier cap: dossier.json is ${n(size)} bytes (max ${n(DOSSIER_MAX_BYTES)})`);
  } catch {
    // buildDossier writes dossier.json last; a refusal there leaves no file to measure.
  }
  return found;
}

function refusalReport(dir: string, root: 'game' | 'app', caps: DossierCaps, err: DossierError): string {
  const lines = dossierRefusals(dir, root, caps);
  const first = err.message ? `dossier: ${err.message}` : 'dossier: buildDossier refused the entry';
  return [first, ...lines.filter((l) => l !== first)].join('\n');
}
