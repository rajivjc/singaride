/**
 * Takes pictures of a place from all sides, to check a building. Needs `npm run dev`
 * running in another window, and Playwright with a Chromium.
 *
 *     node tools/buildings/view.cjs 1.28684,103.85448 shots
 *     node tools/buildings/view.cjs 1.28684,103.85448 shots --distance 25,120 --height 1.7,30 --angles 0,45 --aim 5
 *
 * Each distance in metres goes with the height beside it. An angle of 0 looks at the
 * place from the north, 90 from the east. `--aim` is the height the camera looks at.
 */
const { mkdirSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { parseArgs } = require('node:util');
const { chromium } = require('playwright');

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    distance: { type: 'string', default: '25,120' },
    height: { type: 'string', default: '1.7,25' },
    angles: { type: 'string', default: '0,90,180,270' },
    aim: { type: 'string', default: '6' },
    port: { type: 'string', default: '5173' },
  },
});
const numbers = (list) => list.split(',').map(Number);

async function main([place, folder = 'shots']) {
  if (!place) throw new Error('Give the place as latitude,longitude');
  mkdirSync(folder, { recursive: true });
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => console.log('Page error:', e.message));
  await page.goto(`http://localhost:${values.port}/?paused&at=${place}`);
  await page.waitForFunction(() => window.app);
  // Load everything without drawing, which is slow on a machine with no graphics card.
  await page.evaluate(async () => {
    const { app } = window;
    app.draw = app.renderer.render.bind(app.renderer);
    app.renderer.render = () => {};
    for (let i = 0, calm = 0; i < 3000 && calm < 5; i++) {
      app.step(1 / 60);
      calm = i > 20 && app.world.streamer.counts.pending === 0 ? calm + 1 : 0;
      await new Promise((done) => setTimeout(done, 4));
    }
  });
  const heights = numbers(values.height);
  for (const [i, distance] of numbers(values.distance).entries()) {
    for (const angle of numbers(values.angles)) {
      const shot = { distance, angle, height: heights[Math.min(i, heights.length - 1)], aim: Number(values.aim) };
      const { image, triangles } = await page.evaluate(({ distance, angle, height, aim }) => {
        const { app } = window;
        const { x, y, z } = app.rider.position;
        const camera = app.camera.clone();
        const a = (angle * Math.PI) / 180;
        camera.position.set(x + Math.sin(a) * distance, y + height, z - Math.cos(a) * distance);
        camera.lookAt(x, y + aim, z);
        camera.updateMatrixWorld(true);
        app.renderer.info.reset();
        app.draw(app.scene, camera);
        return { image: app.renderer.domElement.toDataURL('image/jpeg', 0.9), triangles: app.renderer.info.render.triangles };
      }, shot);
      const file = join(folder, `${distance}m-${angle}.jpg`);
      writeFileSync(file, Buffer.from(image.split(',')[1], 'base64'));
      console.log(`${file}  ${Math.round(triangles / 1000)}k triangles in view`);
    }
  }
  await browser.close();
}

main(positionals).catch((error) => {
  console.error(error.message);
  process.exit(1);
});
