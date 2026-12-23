/* Сборка assets/scene.js из scene.js. Нужны пакеты three и vite (npm i three@0.186 vite).
   Запуск: NODE_MODULES=/путь/к/node_modules node _src/scene/build.mjs */
import { pathToFileURL, fileURLToPath } from 'node:url';
import path from 'node:path';
const modules = process.env.NODE_MODULES, here = path.dirname(fileURLToPath(import.meta.url));
const { build } = await import(pathToFileURL(path.join(modules, 'vite/dist/node/index.js')));
await build({
  configFile: false, root: here, publicDir: false, logLevel: 'warn',
  resolve: { alias: [
    { find: /^three\/addons\//, replacement: path.join(modules, 'three/examples/jsm/') },
    { find: /^three$/, replacement: path.join(modules, 'three/build/three.module.js') },
  ] },
  build: { outDir: path.join(here, '../../assets'), emptyOutDir: false, modulePreload: false, rolldownOptions: { preserveEntrySignatures: 'strict', input: path.join(here, 'scene.js'), output: { entryFileNames: 'scene.js', codeSplitting: false } } },
});
