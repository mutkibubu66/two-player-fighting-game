// CLASH OF SPARKS — the entrypoint handed to the program/v1 grader (Node 22,
// standard library only). It gathers the deliverable into the output directory
// the grader reads: the playable game under game/, the real screenshots under
// screenshots/, and a dossier.json the judge reads, built by the vendored
// make.fun library. Run it locally with MAKEFUN_OUTPUT_DIR set to a scratch
// directory first — a refusal there is a refusal the grader would make too:
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// To play the game itself while developing, run `node serve.ts` instead and
// open http://localhost:8080 in a desktop browser.
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  buildDossier,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The caps the scorer enforces (from its reference/gate.json): a text budget
// for the dossier, at most four screenshots of at most 256 KiB each, and the
// game tree itself capped in files, bytes and path length.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function gather() {
  fs.mkdirSync(outDir, { recursive: true });
  fs.cpSync(path.join(here, 'game'), path.join(outDir, 'game'), { recursive: true });
  fs.mkdirSync(path.join(outDir, 'screenshots'), { recursive: true });
  const shots = path.join(here, 'screenshots');
  if (fs.existsSync(shots)) fs.cpSync(shots, path.join(outDir, 'screenshots'), { recursive: true });
}

function human(n: number): string {
  return n.toLocaleString('en-US');
}

// Every refusal the dossier builder would raise for this output, one line
// each. buildDossier itself stops at the first, so this walk re-derives the
// same rules to list them all at once: the game tree's shape, the screenshots'
// shape, and the index page the browser opens.
function allRefusals(): string[] {
  const problems: string[] = [];
  const gameDir = path.join(outDir, 'game');
  const maxEntries = caps.game_max_files ?? Infinity;
  const maxTreeBytes = caps.game_max_bytes ?? Infinity;
  const maxPathBytes = caps.game_path_max_bytes ?? GAME_PATH_MAX_BYTES;

  if (!isDir(gameDir)) {
    problems.push('dossier: game/ is missing or not a directory (it is a directory of static files, its index.html at its root)');
  } else {
    let entries = 0;
    let totalBytes = 0;
    let indexBytes = -1;
    const stack: string[] = [''];
    const perTop = new Map<string, number>();
    while (stack.length > 0) {
      const rel = stack.pop()!;
      const dir = rel === '' ? gameDir : path.join(gameDir, rel);
      let listing: fs.Dirent[];
      try {
        listing = fs.readdirSync(dir, { withFileTypes: true });
      } catch {
        problems.push(`dossier: game/${rel === '' ? '' : `${rel}/`} cannot be read`);
        continue;
      }
      for (const entry of listing) {
        const relPath = rel === '' ? entry.name : `${rel}/${entry.name}`;
        if (Buffer.byteLength(relPath) > maxPathBytes) {
          problems.push(`dossier cap: game/${relPath} is a path of ${human(Buffer.byteLength(relPath))} bytes (max ${human(maxPathBytes)})`);
        }
        entries += 1;
        const top = relPath.split('/')[0]!;
        perTop.set(top, (perTop.get(top) ?? 0) + 1);
        const full = path.join(gameDir, relPath);
        const stat = fs.lstatSync(full);
        if (stat.isDirectory()) stack.push(relPath);
        else if (stat.isFile()) {
          totalBytes += stat.size;
          if (relPath === 'index.html') indexBytes = stat.size;
        } else {
          problems.push(`dossier: game/${relPath} is a symbolic link or special file (game/ holds plain files and directories only)`);
        }
      }
    }
    if (entries > maxEntries) {
      const biggest = [...perTop.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3)
        .map(([top, count]) => `game/${top}/ (${human(count)})`);
      problems.push(`dossier cap: game/ has ${human(entries)} files and directories (max ${human(maxEntries)})${biggest.length > 0 ? `; the most in ${biggest.join(', ')}` : ''}`);
    }
    if (totalBytes > maxTreeBytes) {
      problems.push(`dossier cap: game/'s files come to ${human(totalBytes)} bytes (max ${human(maxTreeBytes)})`);
    }
    if (indexBytes === -1) problems.push('dossier: game/index.html is missing (the page a browser opens, at game/\'s root)');
    else if (indexBytes > INDEX_HTML_MAX_BYTES) problems.push(`dossier cap: game/index.html is ${human(indexBytes)} bytes (max ${human(INDEX_HTML_MAX_BYTES)})`);
  }

  const shotsDir = path.join(outDir, 'screenshots');
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!isDir(shotsDir)) {
    problems.push('dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)');
  } else {
    const names = fs.readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (names.length === 0) problems.push('dossier: screenshots/ holds no image (the first by name is the cover)');
    if (names.length > maxShots) {
      problems.push(`dossier cap: screenshots/ has ${human(names.length)} files (max ${human(maxShots)}): ${names.join(', ')}`);
    }
    const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of names) {
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        problems.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
      }
      const file = path.join(shotsDir, name);
      const size = fs.lstatSync(file).size;
      if (size > maxShotBytes) problems.push(`dossier cap: screenshots/${name} is ${human(size)} bytes (max ${human(maxShotBytes)})`);
      const head = Buffer.alloc(8);
      const fd = fs.openSync(file, 'r');
      try { fs.readSync(fd, head, 0, 8, 0); } finally { fs.closeSync(fd); }
      const isPng = head.equals(pngMagic);
      const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
      if (!isPng && !isJpeg) {
        problems.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images: keep a file such as shots.json beside it)`);
      }
    }
  }
  return problems;
}

function isDir(p: string): boolean {
  try { return fs.lstatSync(p).isDirectory(); } catch { return false; }
}

gather();
try {
  fs.writeFileSync(path.join(outDir, 'dossier.json'), buildDossier(outDir, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  const found = allRefusals();
  const lines = found.length === 0
    ? [`main.ts: no dossier.json written: ${err.message}`]
    : [
        `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length === 1 ? '1 reason' : `${found.length} reasons`}):`,
        ...found.map((line) => `  ${line}`),
        `(buildDossier stopped at the first it met: ${err.message})`,
      ];
  console.error(lines.join('\n'));
  process.exitCode = 1;
}
