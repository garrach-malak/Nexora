import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import esbuild from 'esbuild';

const ALLOWED_ROOT_FILES = [
  '.env.example',
  '.gitignore',
  'README.md',
  'index.html',
  'metadata.json',
  'package.json',
  'server.ts',
  'tsconfig.json',
  'vite.config.ts',
];

const ALLOWED_DIRS = ['src', 'server', 'supabase'];

const crcTable = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = crcTable[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function collectFiles(rootDir: string): Array<{ relPath: string; absPath: string }> {
  const results: Array<{ relPath: string; absPath: string }> = [];

  for (const file of ALLOWED_ROOT_FILES) {
    const abs = path.resolve(rootDir, file);
    if (abs.startsWith(rootDir + path.sep) && fs.existsSync(abs) && fs.statSync(abs).isFile()) {
      results.push({ relPath: file, absPath: abs });
    }
  }

  const walk = (dirRel: string) => {
    const absDir = path.resolve(rootDir, dirRel);
    if (!absDir.startsWith(rootDir + path.sep) || !fs.existsSync(absDir)) return;
    const entries = fs.readdirSync(absDir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.name.startsWith('.') || entry.name === 'node_modules' || entry.name === 'dist') {
        continue;
      }
      const nextRel = path.posix.join(dirRel, entry.name);
      const nextAbs = path.resolve(absDir, entry.name);
      if (!nextAbs.startsWith(rootDir + path.sep)) continue;
      if (entry.isDirectory()) {
        walk(nextRel);
      } else if (entry.isFile() && !entry.name.endsWith('.db') && !entry.name.endsWith('.zip')) {
        results.push({ relPath: nextRel, absPath: nextAbs });
      }
    }
  };

  for (const dir of ALLOWED_DIRS) {
    walk(dir);
  }

  return results;
}

async function ensureCompiledCss(rootDir: string): Promise<string> {
  const assetsDir = path.join(rootDir, 'dist', 'assets');
  const findCss = () => {
    if (!fs.existsSync(assetsDir)) return null;
    const cssFiles = fs.readdirSync(assetsDir).filter((f) => f.endsWith('.css'));
    if (cssFiles.length === 0) return null;
    return cssFiles.map((f) => fs.readFileSync(path.join(assetsDir, f), 'utf8')).join('\n');
  };

  const existing = findCss();
  if (existing) return existing;

  const { build } = await import('vite');
  await build({ root: rootDir, logLevel: 'silent' });
  return findCss() || '';
}

export async function buildStandaloneBrowserHtml(rootDir = process.cwd()): Promise<string> {
  const resolvedRoot = path.resolve(rootDir);
  const cssContent = await ensureCompiledCss(resolvedRoot);

  const result = await esbuild.build({
    entryPoints: [path.join(resolvedRoot, 'src', 'main.tsx')],
    bundle: true,
    write: false,
    format: 'iife',
    platform: 'browser',
    target: ['es2020'],
    minify: true,
    define: {
      'process.env.NODE_ENV': '"production"',
    },
    loader: {
      '.jpg': 'dataurl',
      '.jpeg': 'dataurl',
      '.png': 'dataurl',
      '.svg': 'dataurl',
      '.css': 'empty',
    },
  });

  const jsCode = (result.outputFiles?.[0]?.text || '').replace(/<\/script/gi, '<\\/script');
  const safeCss = cssContent.replace(/<\/style/gi, '<\\/style');

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>NEXORA — Learn Together. Grow Together.</title>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link
      href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@500;600;700&family=IBM+Plex+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
      rel="stylesheet"
    />
    <style>${safeCss}</style>
  </head>
  <body>
    <div id="root"></div>
    <script>window.__NEXORA_STANDALONE__ = true;</script>
    <script>${jsCode}</script>
  </body>
</html>`;
}

export async function buildProjectZipBuffer(rootDir = process.cwd()): Promise<Buffer> {
  const resolvedRoot = path.resolve(rootDir);
  const diskFiles = collectFiles(resolvedRoot);
  const standaloneHtml = await buildStandaloneBrowserHtml(resolvedRoot);

  const entries: Array<{ relPath: string; data: Buffer }> = [
    { relPath: 'NEXORA-OPEN-IN-BROWSER.html', data: Buffer.from(standaloneHtml, 'utf8') },
    ...diskFiles.map((f) => ({ relPath: f.relPath, data: fs.readFileSync(f.absPath) })),
  ];

  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  const now = new Date();
  const dosTime =
    ((now.getHours() & 0x1f) << 11) |
    ((now.getMinutes() & 0x3f) << 5) |
    ((now.getSeconds() >> 1) & 0x1f);
  const dosDate =
    (((Math.max(1980, now.getFullYear()) - 1980) & 0x7f) << 9) |
    (((now.getMonth() + 1) & 0x0f) << 5) |
    (now.getDate() & 0x1f);

  for (const entry of entries) {
    const raw = entry.data;
    const compressed = zlib.deflateRawSync(raw);
    const crc = crc32(raw);
    const nameBuf = Buffer.from(`nexora/${entry.relPath}`, 'utf8');

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0x0800, 6);
    localHeader.writeUInt16LE(8, 8);
    localHeader.writeUInt16LE(dosTime, 10);
    localHeader.writeUInt16LE(dosDate, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(raw.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBuf, compressed);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0x0800, 8);
    centralHeader.writeUInt16LE(8, 10);
    centralHeader.writeUInt16LE(dosTime, 12);
    centralHeader.writeUInt16LE(dosDate, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(compressed.length, 20);
    centralHeader.writeUInt32LE(raw.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + compressed.length;
  }

  const centralDirBuffer = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDirBuffer.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDirBuffer, eocd]);
}
