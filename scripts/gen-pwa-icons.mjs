import sharp from 'sharp';
import { readFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const SVG = readFileSync(resolve(ROOT, 'public/assets/turtle-logo.svg'));
const OUT = resolve(ROOT, 'public/icons');
mkdirSync(OUT, { recursive: true });

const PAPER = '#FAFBF6';
const GREEN = '#74BB01';

async function render({ size, logoFraction, bg, file }) {
  const logoSize = Math.round(size * logoFraction);
  const logo = await sharp(SVG, { density: 600 })
    .resize(logoSize, logoSize, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();
  const offset = Math.round((size - logoSize) / 2);
  await sharp({
    create: { width: size, height: size, channels: 4, background: bg },
  })
    .composite([{ input: logo, top: offset, left: offset }])
    .png()
    .toFile(resolve(OUT, file));
  console.log('wrote', file);
}

await render({ size: 192, logoFraction: 0.78, bg: PAPER, file: 'icon-192.png' });
await render({ size: 512, logoFraction: 0.78, bg: PAPER, file: 'icon-512.png' });
await render({ size: 192, logoFraction: 0.6,  bg: GREEN, file: 'icon-maskable-192.png' });
await render({ size: 512, logoFraction: 0.6,  bg: GREEN, file: 'icon-maskable-512.png' });
await render({ size: 180, logoFraction: 0.78, bg: PAPER, file: 'apple-touch-icon.png' });
