// Draws the app icons. Needs Playwright's Chromium: node scripts/icons.mjs <path to a folder with playwright installed> [only names starting with this]
import { createRequire } from 'node:module';
import path from 'node:path';

const { chromium } = createRequire(path.resolve(process.argv[2] ?? '.', 'package.json'))('playwright');

// A ring of days with one missed, and the small step that closes the gap.
const point = (deg, r) => [512 + r * Math.cos((deg * Math.PI) / 180), 512 + r * Math.sin((deg * Math.PI) / 180)];
const mark = (ink, dot, scale) => {
  const [x1, y1] = point(-16, 300);
  const [x2, y2] = point(-74, 300);
  const [dx, dy] = point(-45, 300);
  return `<g transform="translate(512 512) scale(${scale}) translate(-512 -512)" fill="none" stroke="${ink}" stroke-linecap="round" stroke-linejoin="round">
    <path d="M${x1} ${y1} A300 300 0 1 1 ${x2} ${y2}" stroke-width="84"/>
    <path d="M392 520 L480 608 L640 440" stroke-width="84"/>
    <circle cx="${dx}" cy="${dy}" r="58" fill="${dot}" stroke="none"/></g>`;
};
const BLUE = '#2743D9';
const GOLD = '#FFC42E';
const files = {
  'icon.png': [1024, `<rect width="1024" height="1024" fill="${BLUE}"/>${mark('#fff', GOLD, 1)}`],
  'icon-foreground.png': [1024, mark('#fff', GOLD, 0.62)],
  'icon-monochrome.png': [1024, mark('#fff', '#fff', 0.62)],
  'icon-notification.png': [96, mark('#fff', '#fff', 1.3)],
  'web/icon-192.png': [192, `<rect width="1024" height="1024" rx="230" fill="${BLUE}"/>${mark('#fff', GOLD, 1)}`],
  'web/icon-512.png': [512, `<rect width="1024" height="1024" rx="230" fill="${BLUE}"/>${mark('#fff', GOLD, 1)}`],
  'web/favicon.png': [96, `<rect width="1024" height="1024" rx="230" fill="${BLUE}"/>${mark('#fff', GOLD, 1.12)}`],
  // Android trims these to its own shape, and iPhones round the corners themselves.
  'web/icon-maskable-512.png': [512, `<rect width="1024" height="1024" fill="${BLUE}"/>${mark('#fff', GOLD, 0.78)}`],
  'web/apple-touch-icon.png': [180, `<rect width="1024" height="1024" fill="${BLUE}"/>${mark('#fff', GOLD, 0.92)}`],
  'splash.png': [512, `<circle cx="512" cy="512" r="512" fill="${BLUE}"/>${mark('#fff', GOLD, 0.82)}`],
};

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
for (const [name, [size, body]] of Object.entries(files)) {
  if (process.argv[3] && !name.startsWith(process.argv[3])) continue;
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<body style="margin:0"><svg width="${size}" height="${size}" viewBox="0 0 1024 1024" style="display:block">${body}</svg>`);
  await page.screenshot({ path: new URL(name.startsWith('web/') ? `../public/icons/${name.slice(4)}` : `../assets/${name}`, import.meta.url).pathname, omitBackground: true });
  await page.close();
}
await browser.close();
