// Builds the website: node scripts/web.mjs [folder, dist/web if left out]
// WEB_BASE is the folder it is served from. GitHub Pages uses the name of the repository.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFile, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const out = path.resolve(root, process.argv[2] ?? 'dist/web');
const base = (process.env.WEB_BASE ?? '/habit-league').replace(/\/$/, '');

await rm(out, { recursive: true, force: true });
execFileSync('npx', ['expo', 'export', '--platform', 'web', '--output-dir', out], { cwd: root, stdio: 'inherit', env: { ...process.env, WEB_BASE: base } });

const read = (name) => readFile(path.join(out, name), 'utf8');
const write = (name, text) => writeFile(path.join(out, name), text);

// Only our own files may run or load, which is what keeps a sign-in stored in the browser safe.
const service = process.env.EXPO_PUBLIC_SUPABASE_URL ? ` ${new URL(process.env.EXPO_PUBLIC_SUPABASE_URL).origin}` : '';
const policy = `default-src 'self'; connect-src 'self'${service}; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; object-src 'none'; base-uri 'none'; form-action 'none'`;
let html = await read('index.html');
html = html
  .replace(/<!-- scripts\/web.mjs[^>]*-->/, `<meta http-equiv="Content-Security-Policy" content="${policy}" />`)
  .replace(/(href|src)="\/(?!\/)([^"]*)"/g, (all, attribute, file) => (`/${file}`.startsWith(`${base}/`) ? all : `${attribute}="${base}/${file}"`));
await write('index.html', html);

const files = (await readdir(out, { recursive: true, withFileTypes: true }))
  .filter((f) => f.isFile())
  .map((f) => path.relative(out, path.join(f.parentPath, f.name)).split(path.sep).join('/'))
  .filter((f) => !['sw.js', 'metadata.json', 'index.html'].includes(f))
  .sort();
const hash = createHash('sha256').update(html);
for (const file of files) hash.update(file).update(await readFile(path.join(out, file)));
const worker = (await read('sw.js'))
  .replace('const FILES = [];', `const FILES = ${JSON.stringify(['./', ...files])};`)
  .replace("'dev'", `'${hash.digest('hex').slice(0, 12)}'`);
if (worker.includes("'dev'") || worker.includes('FILES = []')) throw new Error('sw.js changed shape, so its file list was not filled in.');
await write('sw.js', worker);

// GitHub Pages shows this for any address that isn't a file, such as /settings.
await copyFile(path.join(out, 'index.html'), path.join(out, '404.html'));
// Without it GitHub Pages leaves out folders that start with an underscore.
await write('.nojekyll', '');
console.log(`Built ${files.length} files for ${base || '/'} in ${out}`);
