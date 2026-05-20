import sharp from 'sharp';
import { readFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const SVG_SOURCE = readFileSync(resolve(ROOT, 'public/assets/turtle-logo.svg'), 'utf8');
const OUT = resolve(ROOT, 'public/icons');
mkdirSync(OUT, { recursive: true });

const PAPER = '#FAFBF6';

const PALETTES = {
  green: {
    primary:   '#74BB01',
    secondary: '#3C813D',
    maskableBg: '#74BB01',
    prefix: '',
  },
  red: {
    primary:   '#E5342B',
    secondary: '#C42118',
    maskableBg: '#E5342B',
    prefix: 'admin-',
  },
};

const GREEN_PRIMARY_RE = /rgb\(116,\s*187,\s*1\)/gi;
const GREEN_SECONDARY_RE = /rgb\(60,\s*129,\s*61\)/gi;

function recolor(palette) {
  return Buffer.from(
    SVG_SOURCE
      .replace(GREEN_PRIMARY_RE, palette.primary)
      .replace(GREEN_SECONDARY_RE, palette.secondary),
    'utf8',
  );
}

async function render({ size, logoFraction, bg, file, svgBuffer }) {
  const logoSize = Math.round(size * logoFraction);
  const logo = await sharp(svgBuffer, { density: 600 })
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

for (const palette of Object.values(PALETTES)) {
  const svgBuffer = recolor(palette);
  const p = palette.prefix;
  await render({ size: 192, logoFraction: 0.78, bg: PAPER,              file: `${p}icon-192.png`,           svgBuffer });
  await render({ size: 512, logoFraction: 0.78, bg: PAPER,              file: `${p}icon-512.png`,           svgBuffer });
  await render({ size: 192, logoFraction: 0.6,  bg: palette.maskableBg, file: `${p}icon-maskable-192.png`,  svgBuffer });
  await render({ size: 512, logoFraction: 0.6,  bg: palette.maskableBg, file: `${p}icon-maskable-512.png`,  svgBuffer });
  await render({ size: 180, logoFraction: 0.78, bg: PAPER,              file: `${p}apple-touch-icon.png`,   svgBuffer });
}
