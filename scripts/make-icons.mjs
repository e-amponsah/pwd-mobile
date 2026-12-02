// Builds the app icons in assets/images from the Ability Connect mark (run: npm run icons).
// Uses sharp (a dev dependency; not part of the app itself).
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const BRAND = '#0e4a36';
const out = (file) => fileURLToPath(new URL(`../assets/images/${file}`, import.meta.url));
await mkdir(fileURLToPath(new URL('../assets/images/', import.meta.url)), { recursive: true });

// Two linked rings, gold and white. `tile` adds the rounded green square of the web favicon.
const mark = ({ size, tile, gold = '#f2b33d', white = '#ffffff' }) => `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="${size}" height="${size}">
  ${tile ? `<rect width="32" height="32" rx="8" fill="${BRAND}"/>` : ''}
  <circle cx="12" cy="16" r="6" fill="none" stroke="${gold}" stroke-width="3"/>
  <circle cx="20" cy="16" r="6" fill="none" stroke="${white}" stroke-width="3"/>
</svg>`;
const png = (svg) => sharp(Buffer.from(svg), { density: 1200 }).png();

/** The mark at `scale` of the canvas, centred on a background (or transparent). */
async function centred(size, scale, background, colours = {}) {
  const inner = Math.round(size * scale);
  const logo = await png(mark({ size: inner, ...colours })).resize(inner, inner).toBuffer();
  return sharp({ create: { width: size, height: size, channels: 4, background } }).composite([{ input: logo, gravity: 'center' }]).png();
}

const clear = { r: 0, g: 0, b: 0, alpha: 0 };
await Promise.all([
  // App icon: full-bleed green with the mark (stores round the corners themselves).
  centred(1024, 0.78, BRAND).then((i) => i.toFile(out('icon.png'))),
  // Android adaptive icon: the mark inside the 66% safe zone; the background colour is in app.json.
  centred(1024, 0.6, clear).then((i) => i.toFile(out('android-icon-foreground.png'))),
  centred(1024, 0.6, clear, { gold: '#ffffff' }).then((i) => i.toFile(out('android-icon-monochrome.png'))),
  // Splash: the mark on the green splash background (colour set in app.json).
  centred(512, 0.9, clear).then((i) => i.toFile(out('splash-icon.png'))),
  // Android status-bar notification icon: white on transparent.
  centred(96, 0.9, clear, { gold: '#ffffff' }).then((i) => i.toFile(out('notification-icon.png'))),
  png(mark({ size: 48, tile: true })).resize(48, 48).toFile(out('favicon.png')),
]);
console.log('Icons written to assets/images');
