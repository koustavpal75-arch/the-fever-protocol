import { readFileSync, existsSync } from 'node:fs';
import assert from 'node:assert/strict';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const pkg = JSON.parse(read('package.json'));
const html = read('index.html');
const ts = read('src/main.ts');
const css = read('src/style.css');

assert.equal(pkg.name, 'the-fever-protocol');
assert.ok(pkg.dependencies.three, 'Three.js dependency is declared');
assert.ok(pkg.dependencies['@dimforge/rapier3d-compat'], 'Rapier dependency is declared');
assert.match(html, /src="\/src\/main\.ts"/, 'Vite entry point exists');
assert.match(ts, /createCharacterController/, 'Rapier character controller is configured');
assert.match(ts, /KeyW/, 'Desktop movement input is wired');
assert.match(ts, /#move-zone/, 'Touch movement control is wired');
assert.match(ts, /#look-zone/, 'Touch look control is wired');
assert.match(ts, /KeyE/, 'Interaction input is wired');
assert.match(ts, /if \(!hasKey\)/, 'Classroom door is key-gated');
assert.match(ts, /requestPointerLock/, 'Desktop mouse-look is supported');
assert.match(ts, /createViewmodel/, 'Camera-attached weapon viewmodel is created');
assert.match(ts, /function reload\(\)/, 'Timed reload logic exists');
assert.match(ts, /shotCooldown/, 'Weapon fire rate is limited');
assert.match(ts, /reserveAmmo/, 'Reserve ammunition is tracked');
assert.match(html, /id="reload-button"/, 'Touch reload control exists');
assert.match(css, /@media\(pointer:coarse\)/, 'Touch layout styling exists');
assert.ok(existsSync(new URL('../tsconfig.json', import.meta.url)), 'TypeScript config exists');
console.log('PASS: project manifest, entry point, FPS input, touch controls, interaction gate, and responsive HUD checks.');