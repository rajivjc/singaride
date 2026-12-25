/**
 * Takes a picture of each place in a robot report, with a red post on the spot. Needs
 * the app running (`npm run dev`) and Playwright with a Chromium.
 *
 *     node tools/robot/pictures.cjs robot-report.json shots --what stuck,invisible --layer buildings --count 12
 *
 * Also saves all.jpg, with every picture on one sheet.
 */
const { mkdirSync, readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { parseArgs } = require('node:util');
const { chromium } = require('playwright');

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    what: { type: 'string', default: 'stuck,start,invisible,low' },
    layer: { type: 'string' },
    count: { type: 'string', default: '9' },
    distance: { type: 'string', default: '9' },
    port: { type: 'string', default: '5173' },
  },
});

async function main([report, folder = 'shots']) {
  if (!report) throw new Error('Give the report made by run.ts --out');
  const wanted = JSON.parse(readFileSync(report, 'utf8'))
    .filter((f) => values.what.split(',').includes(f.what) && (!values.layer || f.layer === values.layer))
    .slice(0, Number(values.count))
    .map((f, i) => ({ ...f, file: join(folder, `${String(i + 1).padStart(2, '0')}-${f.what}-${f.at}.jpg`) }));
  mkdirSync(folder, { recursive: true });
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const queue = [...wanted];
  const shoot = async () => {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    page.on('pageerror', (e) => console.log('Page error:', e.message));
    while (queue.length) {
      const f = queue.shift();
      await page.goto(`http://localhost:${values.port}/?paused&at=${f.at}`);
      await page.waitForFunction(() => window.app, null, { timeout: 60000 });
      const image = await page.evaluate(async ({ x, y, z, heading, distance }) => {
        const { app } = window;
        const draw = app.renderer.render.bind(app.renderer);
        app.renderer.render = () => {};
        for (let i = 0, calm = 0; i < 3000 && calm < 5; i++) {
          app.step(1 / 60);
          calm = i > 20 && app.world.streamer.counts.pending === 0 ? calm + 1 : 0;
          await new Promise((done) => setTimeout(done, 4));
        }
        // Any mesh will do as a start for the post, so that three.js need not be loaded twice.
        let mesh;
        app.scene.traverse((o) => { if (!mesh && o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh) mesh = o; });
        const Buffer = mesh.geometry.attributes.position.constructor;
        const geometry = new mesh.geometry.constructor();
        const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].flatMap(([a, b]) => [a * 0.07, 0, b * 0.07, a * 0.07, 2.2, b * 0.07]);
        geometry.setAttribute('position', new Buffer(new Float32Array(corners), 3));
        geometry.setIndex([0, 1, 2, 3, 4, 5, 6, 7].flatMap((i) => (i % 2 ? [i, (i + 1) % 8, (i + 2) % 8] : [i, i + 1, (i + 2) % 8])));
        geometry.computeVertexNormals();
        const red = app.scene.background?.isColor ? app.scene.background.clone() : app.scene.fog.color.clone();
        const Material = app.materials.get?.('wall')?.constructor ?? mesh.material.constructor;
        const post = new mesh.constructor(geometry, new Material({ color: red.set('#ff1030'), emissive: red, side: 2 }));
        post.position.set(x, y, z);
        app.scene.add(post);
        const camera = app.camera.clone();
        camera.position.set(x - Math.sin(heading) * distance, y + 2.8, z + Math.cos(heading) * distance);
        camera.lookAt(x, y + 1, z);
        camera.updateMatrixWorld(true);
        post.updateMatrixWorld(true);
        draw(app.scene, camera);
        return app.renderer.domElement.toDataURL('image/jpeg', 0.88);
      }, { ...f, distance: Number(values.distance) });
      f.image = image;
      writeFileSync(f.file, Buffer.from(image.split(',')[1], 'base64'));
      console.log(`${f.file}  ${f.layer}, size ${f.size}: ${f.detail}`);
    }
    await page.close();
  };
  await Promise.all([shoot(), shoot(), shoot()]);
  const sheet = await browser.newPage({ viewport: { width: 1500, height: 400 } });
  const cells = wanted.map((f, i) => `<figure><img src="${f.image}"><figcaption>${i + 1}. ${f.what} at ${f.at}, ${f.layer}</figcaption></figure>`);
  await sheet.setContent(`<style>body{margin:0;display:grid;grid-template-columns:repeat(3,1fr);gap:6px;font:15px sans-serif}figure{margin:0}img{width:100%;display:block}</style>${cells.join('')}`);
  await sheet.screenshot({ path: join(folder, 'all.jpg'), type: 'jpeg', quality: 85, fullPage: true });
  await browser.close();
}

main(positionals).catch((error) => {
  console.error(error.message);
  process.exit(1);
});
