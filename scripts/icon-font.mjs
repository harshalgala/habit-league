// Cuts Google's icon font down to the icons in src/components/glyphs.ts, for the website. Run it after adding an icon:
//   npm install --no-save subset-font && node scripts/icon-font.mjs
import subsetFont from 'subset-font';
import { readFile, writeFile } from 'node:fs/promises';

const file = (path) => new URL(`../${path}`, import.meta.url);
const codes = [...(await readFile(file('src/components/glyphs.ts'), 'utf8')).matchAll(/0x([0-9a-f]+)/g)].map((m) => parseInt(m[1], 16));
const font = await readFile(file('node_modules/@expo-google-fonts/material-symbols/400Regular/MaterialSymbols_400Regular.ttf'));
await writeFile(file('assets/web-icons.ttf'), await subsetFont(font, String.fromCodePoint(...codes), { targetFormat: 'sfnt' }));
console.log(`${codes.length} icons`);
