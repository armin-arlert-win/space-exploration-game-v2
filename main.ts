// main.ts — hand the FARLIGHT SURVEY entry in.
// Copies game/ and screenshots/ from this repository into the output
// directory and writes /output/dossier.json with buildDossier from
// vendor/makefun-game.ts. Node 22+ standard library only, no network,
// deterministic: two runs write identical bytes.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

// Caps from the competition: text, screenshots, and the game tree.
const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function repoRoot(): string {
  // import.meta.url names main.ts itself; '.' is its own directory.
  return fileURLToPath(new URL('.', import.meta.url));
}

function outputDir(): string {
  // Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output.
  const fromEnv = process.env.MAKEFUN_OUTPUT_DIR;
  if (fromEnv && fromEnv.length > 0) return fromEnv;
  return '/output';
}

// List every file under a directory, relative POSIX paths, sorted.
function listFiles(dir: string, base: string): string[] {
  const out: string[] = [];
  const walk = (d: string): void => {
    for (const name of readdirSync(d).sort()) {
      const full = join(d, name);
      const rel = full.slice(base.length + 1).split('/').join('/');
      if (statSync(full).isDirectory()) walk(full);
      else out.push(rel);
    }
  };
  walk(dir);
  return out.sort();
}

function main(): void {
  const root = repoRoot();
  const out = outputDir();
  const gameDir = join(root, 'game');
  const shotsDir = join(root, 'screenshots');
  if (!existsSync(gameDir)) throw new Error('main.ts: no game/ directory beside main.ts');
  if (!existsSync(shotsDir)) throw new Error('main.ts: no screenshots/ directory beside main.ts');

  // The dossier is built from the repository's own game/ and screenshots/.
  const dossier = buildDossier(root, CAPS);

  // Fresh output directory: NEVER remove the output directory itself.
  // In the grader /output is a root-owned mount the program user cannot
  // unlink (rmSync on it fails EACCES -> exit 1, which is exactly how v1
  // was rejected); clear only its contents, then rebuild inside it.
  mkdirSync(out, { recursive: true });
  for (const name of readdirSync(out)) {
    rmSync(join(out, name), { recursive: true, force: true });
  }
  mkdirSync(join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  for (const rel of listFiles(gameDir, gameDir)) {
    const dest = join(out, 'game', rel);
    mkdirSync(dirname(dest), { recursive: true });
    cpSync(join(gameDir, rel), dest);
  }
  for (const rel of listFiles(shotsDir, shotsDir)) {
    const dest = join(out, 'screenshots', rel);
    mkdirSync(dirname(dest), { recursive: true });
    cpSync(join(shotsDir, rel), dest);
  }
  writeFileSync(join(out, 'dossier.json'), dossier);
  // Read back what was written: the grader runs the program twice and
  // both runs must write identical bytes, so a partial write must fail
  // loudly here instead of handing in a corrupt dossier.
  if (!readFileSync(join(out, 'dossier.json')).equals(dossier)) {
    throw new Error('main.ts: dossier.json read-back mismatch');
  }

  // A short, stable report on stdout for the grader's log.
  const gameFiles = listFiles(gameDir, gameDir);
  const shotFiles = listFiles(shotsDir, shotsDir);
  const shotBytes = shotFiles.reduce((n, f) => n + readFileSync(join(shotsDir, f)).length, 0);
  console.log(
    'farlight-survey: game files=' + gameFiles.length +
    ' screenshots=' + shotFiles.length + ' (' + shotBytes + ' bytes)' +
    ' dossier=' + dossier.length + ' bytes -> ' + out,
  );
}

main();
