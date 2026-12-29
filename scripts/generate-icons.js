const sharp = require('sharp');
const path = require('path');
const fs = require('fs');

// --ui-blue (dark): oklch(0.69 0.056 243.5)
const BRAND = '#7ea0bc';
const OG_BG = '#131313';

const ROOT = path.join(__dirname, '..');

// Same geometry as icons/icon.pen
const ICON = `<svg width="1024" height="1024" viewBox="0 0 1024 1024" xmlns="http://www.w3.org/2000/svg">
  <rect width="1024" height="1024" fill="#ffffff"/>
  <path d="M256 672l192-192-192-192M512 736h256" fill="none" stroke="${BRAND}"
        stroke-width="48" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

const OG_IMAGE = `<svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg">
  <rect width="100%" height="100%" fill="${OG_BG}"/>
  <text x="50%" y="50%" text-anchor="middle" dominant-baseline="central"
        font-family="Inter, Pretendard, system-ui, sans-serif" font-size="96" fill="${BRAND}">
    <tspan font-weight="700">blue</tspan><tspan font-weight="400">mux</tspan>
  </text>
</svg>`;

const ICONS = [
  { file: 'build-resources/icon.png', size: 1024 },
  { file: 'public/android-chrome-512x512.png', size: 512 },
  { file: 'public/android-chrome-192x192.png', size: 192 },
  { file: 'public/mstile-150x150.png', size: 150 },
  { file: 'public/apple-touch-icon.png', size: 180 },
  { file: 'public/favicon-32x32.png', size: 32 },
  { file: 'public/favicon-16x16.png', size: 16 },
  { file: 'landing-src/images/apple-touch-icon.png', size: 180 },
  { file: 'landing-src/images/favicon-32x32.png', size: 32 },
  { file: 'landing-src/images/favicon-16x16.png', size: 16 },
];

const FAVICONS = ['public/favicon.ico', 'landing-src/images/favicon.ico'];
const FAVICON_SIZES = [16, 32, 48];
/** For the Windows Start menu, which also shows it large. */
const WINDOWS_ICON = 'bin/bluemux.ico';
const WINDOWS_ICON_SIZES = [16, 24, 32, 48, 64, 128, 256];

const renderIcon = (size) =>
  sharp(Buffer.from(ICON)).resize(size, size).ensureAlpha().png().toBuffer();

const buildIco = (images) => {
  const header = Buffer.alloc(6 + images.length * 16);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);

  let offset = header.length;
  images.forEach(({ size, png }, i) => {
    const entry = 6 + i * 16;
    // 256 doesn't fit in a byte and is written as 0
    header.writeUInt8(size % 256, entry);
    header.writeUInt8(size % 256, entry + 1);
    header.writeUInt16LE(1, entry + 4);
    header.writeUInt16LE(32, entry + 6);
    header.writeUInt32LE(png.length, entry + 8);
    header.writeUInt32LE(offset, entry + 12);
    offset += png.length;
  });

  return Buffer.concat([header, ...images.map(({ png }) => png)]);
};

(async () => {
  for (const { file, size } of ICONS) {
    fs.writeFileSync(path.join(ROOT, file), await renderIcon(size));
    console.log(`  ${file}`);
  }

  const renderIco = async (sizes) =>
    buildIco(await Promise.all(sizes.map(async (size) => ({ size, png: await renderIcon(size) }))));
  fs.writeFileSync(path.join(ROOT, WINDOWS_ICON), await renderIco(WINDOWS_ICON_SIZES));
  console.log(`  ${WINDOWS_ICON}`);
  const ico = await renderIco(FAVICON_SIZES);
  for (const file of FAVICONS) {
    fs.writeFileSync(path.join(ROOT, file), ico);
    console.log(`  ${file}`);
  }

  const ogFile = 'landing-src/images/og-image.png';
  await sharp(Buffer.from(OG_IMAGE)).png({ palette: true }).toFile(path.join(ROOT, ogFile));
  console.log(`  ${ogFile}`);
})();
