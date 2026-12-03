import sharp from 'sharp';

const SRC = '../public/icon-512.png';

// 1024 icon source
await sharp(SRC).resize(1024, 1024, { kernel: 'lanczos3' }).png().toFile('assets/icon.png');

// 2732x2732 splash: brand background, centered logo
const logo = await sharp(SRC).resize(720, 720).png().toBuffer();
await sharp({
  create: { width: 2732, height: 2732, channels: 4, background: '#faf7f0' },
})
  .composite([{ input: logo, gravity: 'center' }])
  .png()
  .toFile('assets/splash.png');

console.log('assets ready');
