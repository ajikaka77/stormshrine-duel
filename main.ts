// Stormshrine Duel submission entrypoint (Node 22, standard library only).
//
// The playable game lives in game/ as static files that a desktop browser can open
// offline: game/index.html plus its ES modules, styles and assets. This program does
// two things: it stages game/ and screenshots/ beside the entry into the output
// directory (MAKEFUN_OUTPUT_DIR, default /output), and it writes dossier.json there
// with buildDossier from the vendored make.fun library, using the scorer's caps.
//
// If buildDossier refuses the entry, the run prints a full refusal report explaining
// every reason it can find, then exits with status 1.
//
// To preview locally, run `node serve.ts` and open http://localhost:8080.

import {
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  writeFileSync,
} from 'node:fs';
import { closeSync, openSync, readSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const entryDir = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Stage the entry into the output directory. game/ is required and always copied.
// screenshots/ is copied only when it exists beside the entry; the destination is
// nevertheless created first so buildDossier can report an empty screenshots/
// directory itself instead of this program hiding the problem.
const stage = (name: 'game' | 'screenshots'): void => {
  const to = join(outputDir, name);
  const from = join(entryDir, name);
  if (name === 'screenshots' && !existsSync(from)) {
    mkdirSync(to, { recursive: true });
    return;
  }
  cpSync(from, to, { recursive: true });
};

mkdirSync(outputDir, { recursive: true });
stage('game');
stage('screenshots');

// The scorer's caps, copied from its gate.json. Only text_max_bytes changes the
// dossier bytes; the rest exist so this program refuses exactly what the scorer
// would refuse: more than 4 screenshots or an image over 256 KiB, more than 993
// entries under game/ or 48 MiB of game files, or a game path over 1000 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(refusalReport(outputDir, 'game', caps, err));
  process.exitCode = 1;
}

// ---------------------------------------------------------------------------
// Refusal reporting
//
// buildDossier stops at the first problem it meets. The grader withholds a run's
// output, so a local run is the only place to read the refusal. This reporter
// walks the same input to list every refusal it can find, then repeats the error
// buildDossier itself produced.
// ---------------------------------------------------------------------------

/**
 * List what buildDossier would refuse about `dir`, one line per reason. It mirrors
 * buildDossier's rules but keeps going past the first problem. `root` names the
 * submitted tree, "game" for a game entry.
 */
function dossierRefusals(
  dir: string,
  root: 'game' | 'app',
  caps: DossierCaps,
): string[] {
  const reasons: string[] = [];
  const num = (value: number): string => value.toLocaleString('en-US');

  const capValue = (
    kind: 'max_files' | 'max_bytes' | 'path_max_bytes',
  ): number | undefined =>
    (caps as unknown as Record<string, number | undefined>)[`${root}_${kind}`];

  const isDirectory = (path: string): boolean => {
    try {
      return lstatSync(path).isDirectory();
    } catch {
      return false;
    }
  };

  const list = (path: string, shown: string) => {
    try {
      return readdirSync(path, { withFileTypes: true });
    } catch {
      reasons.push(`dossier: ${shown} cannot be read`);
      return [];
    }
  };

  // Walk the submitted tree the way buildDossier does: every file, directory and
  // link counts as an entry, and file sizes add up to the tree's byte total.
  const treeRoot = join(dir, root);
  const maxEntries = capValue('max_files') ?? Infinity;
  const maxBytes = capValue('max_bytes') ?? Infinity;
  const maxPathBytes = capValue('path_max_bytes') ?? GAME_PATH_MAX_BYTES;

  if (!isDirectory(treeRoot)) {
    reasons.push(
      `dossier: ${root}/ is missing or not a directory (it is a directory of static files, its index.html at its root)`,
    );
  } else {
    const files: { path: string; bytes: number }[] = [];
    const directories: string[] = [];
    const longPaths: string[] = [];
    // Entries per top-level directory, used to point at where a count overflow
    // comes from.
    const perTop = new Map<string, number>();
    let entryCount = 0;

    const stack: string[] = [''];
    while (stack.length > 0) {
      const rel = stack.pop()!;
      const at = rel === '' ? treeRoot : join(treeRoot, rel);
      const shown = rel === '' ? `${root}/` : `${root}/${rel}/`;

      for (const entry of list(at, shown)) {
        const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
        const pathBytes = Buffer.byteLength(path);
        if (pathBytes > maxPathBytes) {
          longPaths.push(
            `dossier cap: ${root}/${path} is a path of ${num(pathBytes)} bytes (max ${num(maxPathBytes)})`,
          );
        }

        entryCount++;
        const top = path.split('/')[0]!;
        const stat = lstatSync(join(treeRoot, path));
        if (stat.isDirectory()) {
          directories.push(path);
          stack.push(path);
        } else if (stat.isFile()) {
          files.push({ path, bytes: stat.size });
        } else {
          reasons.push(
            `dossier: ${root}/${path} is a symbolic link or special file (${root}/ holds plain files and directories only)`,
          );
        }
        if (rel !== '') {
          perTop.set(top, (perTop.get(top) ?? 0) + 1);
        }
      }
    }

    reasons.push(...longPaths.slice(0, 5));
    if (longPaths.length > 5) {
      reasons.push(
        `dossier cap: ... and ${num(longPaths.length - 5)} more paths under ${root}/ over ${num(maxPathBytes)} bytes`,
      );
    }

    if (entryCount > maxEntries) {
      const busiest = [...perTop]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([top, count]) => `${root}/${top}/ (${num(count)})`);
      reasons.push(
        `dossier cap: ${root}/ has ${num(entryCount)} files and directories (max ${num(maxEntries)})${
          busiest.length > 0 ? `; the most in ${busiest.join(', ')}` : ''
        }`,
      );
    }

    const totalBytes = files.reduce((sum, f) => sum + f.bytes, 0);
    if (totalBytes > maxBytes) {
      const largest = [...files]
        .sort((a, b) => b.bytes - a.bytes)
        .slice(0, 3)
        .map((f) => `${root}/${f.path} (${num(f.bytes)} bytes)`);
      reasons.push(
        `dossier cap: ${root}/'s files come to ${num(totalBytes)} bytes (max ${num(maxBytes)}); the largest: ${largest.join(', ')}`,
      );
    }

    const index = files.find((f) => f.path === 'index.html');
    if (directories.includes('index.html')) {
      reasons.push(`dossier: ${root}/index.html is a directory, not the page`);
    } else if (index === undefined) {
      reasons.push(
        `dossier: ${root}/index.html is missing (the page a browser opens, at ${root}/'s root)`,
      );
    } else if (index.bytes > INDEX_HTML_MAX_BYTES) {
      reasons.push(
        `dossier cap: ${root}/index.html is ${num(index.bytes)} bytes (max ${num(INDEX_HTML_MAX_BYTES)})`,
      );
    }
  }

  // Screenshots: plain files whose names do not start with '.', in name order,
  // exactly as buildDossier reads them (the first by name is the cover).
  const shotsDir = join(dir, 'screenshots');
  const maxShots = Math.min(
    caps.screenshots?.max ?? DOSSIER_MAX_IMAGES,
    DOSSIER_MAX_IMAGES,
  );
  const maxShotBytes = Math.min(
    caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES,
    DOSSIER_MAX_BYTES,
  );

  if (!isDirectory(shotsDir)) {
    reasons.push(
      'dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)',
    );
  } else {
    const shots = list(shotsDir, 'screenshots/')
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();

    if (shots.length === 0) {
      reasons.push(
        'dossier: screenshots/ holds no image (the first by name is the cover)',
      );
    }
    if (shots.length > maxShots) {
      reasons.push(
        `dossier cap: screenshots/ has ${num(shots.length)} files (max ${num(maxShots)}): ${shots.join(', ')}`,
      );
    }

    const pngSignature = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    ]);

    for (const name of shots) {
      const path = join(shotsDir, name);

      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        reasons.push(
          `dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`,
        );
      }

      const bytes = lstatSync(path).size;
      if (bytes > maxShotBytes) {
        reasons.push(
          `dossier cap: screenshots/${name} is ${num(bytes)} bytes (max ${num(maxShotBytes)})`,
        );
      }

      const head = Buffer.alloc(8);
      const fd = openSync(path, 'r');
      try {
        readSync(fd, head, 0, 8, 0);
      } finally {
        closeSync(fd);
      }

      const jpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
      if (!head.equals(pngSignature) && !jpeg) {
        reasons.push(
          `dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images: keep a file such as shots.json beside it)`,
        );
      }
    }
  }

  return reasons;
}

/**
 * The stderr text main.ts prints when buildDossier refuses: every refusal
 * dossierRefusals finds, followed by buildDossier's own message.
 */
function refusalReport(
  dir: string,
  root: 'game' | 'app',
  caps: DossierCaps,
  err: Error,
): string {
  let reasons: string[] = [];
  try {
    reasons = dossierRefusals(dir, root, caps);
  } catch {
    // The input changed mid-walk; buildDossier's own words below still explain
    // what it refused.
  }

  if (reasons.length === 0) {
    return `main.ts: no dossier.json written: ${err.message}`;
  }

  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${reasons.length === 1 ? '1 reason' : `${reasons.length} reasons`}):`,
    ...reasons.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
