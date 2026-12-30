import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type RAPIER from '@dimforge/rapier3d-compat';
import './style.css';

let rapier: typeof import('@dimforge/rapier3d-compat').default;

type Target = { mesh: THREE.Object3D; label: string; action: () => void };
const app = document.querySelector<HTMLDivElement>('#app')!;
const loading = document.querySelector<HTMLDivElement>('#loading')!;
const hud = document.querySelector<HTMLDivElement>('#hud')!;
const startScreen = document.querySelector<HTMLDivElement>('#start-screen')!;
const hint = document.querySelector<HTMLDivElement>('#hint')!;
const message = document.querySelector<HTMLDivElement>('#message')!;
const objective = document.querySelector<HTMLDivElement>('#objective')!;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x090b10);
scene.fog = new THREE.FogExp2(0x171d22, 0.008);
const camera = new THREE.PerspectiveCamera(76, innerWidth / innerHeight, .05, 100);
camera.rotation.order = 'YXZ';
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.35));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.32;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
app.prepend(renderer.domElement);

let world: RAPIER.World;
let body: RAPIER.RigidBody;
let collider: RAPIER.Collider;
let controller: RAPIER.KinematicCharacterController;
const clock = new THREE.Clock();
const raycaster = new THREE.Raycaster();
const weaponProbeRaycaster = new THREE.Raycaster();
const keys = new Set<string>();
const targets: Target[] = [];
let viewmodel: THREE.Group;
let recoil = 0;
let weaponObstacleBlend = 0;
let weaponObstacleTarget = 0;
let shotCooldown = 0;
let enemyGroup: THREE.Group;
let enemyVisual: THREE.Group;
let enemyArms: THREE.Object3D[] = [], enemyLegs: THREE.Object3D[] = [];
let enemyMixer: THREE.AnimationMixer | null = null;
const enemyActions = new Map<string, THREE.AnimationAction>();
let enemyCurrentClip = '';
let enemyWalkAction: THREE.AnimationAction | null = null;
let enemyActualSpeed = 0;
let enemyUsesRiggedModel = false;
let enemyState: 'dormant' | 'idle' | 'chase' | 'attack' | 'dead' = 'dormant';
let enemyAttackAnim = 0, enemyDeathTimer = 0, enemyAnimTime = 0, enemyAttackHitDone = false;
let chapterTransitioned = false, chapterComplete = false;
let doorBody: RAPIER.RigidBody | null = null;
let enemyBody: RAPIER.RigidBody;
let enemyCollider: RAPIER.Collider;
let enemyController: RAPIER.KinematicCharacterController;
let enemyAwake = false, enemyHealth = 80, enemyAttackCooldown = 0, playerHealth = 100, gameOver = false;
let yaw = 0, pitch = 0, started = false, hasKey = false, doorOpen = false, ammo = 9, reserveAmmo = 36, reloading = false;
let moveX = 0, moveY = 0, movePointer: number | null = null, lookPointer: number | null = null;
let lastLookX = 0, lastLookY = 0, messageTime = 0;
let audioContext: AudioContext | null = null, audioMaster: GainNode | null = null;
let hallwayLights: THREE.PointLight[] = [], hallwayBulbs: THREE.Mesh[] = [];
let hallwayBeat = 0, hallwayFlicker = 0, hallwayShadowTimer = 0;
let hallwayShadow: THREE.Group | null = null;

const mat = (color: number, roughness = .85, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
function grungeMap(base: string, fleck: string, seed: number) {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = base; ctx.fillRect(0, 0, 512, 512);
  let n = seed;
  const random = () => { n = (n * 1664525 + 1013904223) >>> 0; return n / 4294967296; };
  for (let i = 0; i < 18000; i++) {
    const a = random() * .22;
    ctx.globalAlpha = a; ctx.fillStyle = fleck;
    const x = random() * 512, y = random() * 512, size = .5 + random() * 3.5;
    ctx.fillRect(x, y, size, size * (.5 + random() * 2));
  }
  ctx.globalAlpha = .12; ctx.strokeStyle = '#090b0d'; ctx.lineWidth = 2;
  for (let i = 0; i < 42; i++) {
    const x = random() * 512, y = random() * 512;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (random() - .5) * 34, y + 8 + random() * 42); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 2);
  return texture;
}
function textured(color: number, base: string, fleck: string, roughness = .88, metalness = 0, seed = 1) {
  return new THREE.MeshStandardMaterial({ color, map: grungeMap(base, fleck, seed), roughness, metalness });
}
function polyHavenMaterial(role: 'floor' | 'wall', color: number, repeatX: number, repeatY: number) {
  const loader = new THREE.TextureLoader();
  const loadMap = (file: string, colorMap = false) => {
    const texture = loader.load(new URL(`assets/materials/${role}/${file}`, document.baseURI).href);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(repeatX, repeatY);
    if (colorMap) texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  };
  const material = new THREE.MeshStandardMaterial({
    color,
    map: loadMap('basecolor.jpg', true),
    normalMap: loadMap('normal.jpg'),
    roughnessMap: loadMap('roughness.jpg'),
    roughness: .92,
    metalness: 0
  });
  material.normalScale.set(.72, .72);
  return material;
}

function box(name: string, p: THREE.Vector3, s: THREE.Vector3, m: THREE.Material, solid = true) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(s.x, s.y, s.z), m);
  mesh.name = name; mesh.position.copy(p); mesh.castShadow = true; mesh.receiveShadow = true; scene.add(mesh);
  if (solid) {
    const rb = world.createRigidBody(rapier.RigidBodyDesc.fixed().setTranslation(p.x, p.y, p.z));
    world.createCollider(rapier.ColliderDesc.cuboid(s.x / 2, s.y / 2, s.z / 2), rb);
  }
  return mesh;
}
function light(color: number, intensity: number, x: number, y: number, z: number, distance: number) {
  const lamp = new THREE.PointLight(color, intensity, distance, 2);
  lamp.position.set(x, y, z); scene.add(lamp);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(.05, 8, 8), new THREE.MeshBasicMaterial({ color }));
  bulb.position.copy(lamp.position); scene.add(bulb);
}
function say(text: string, ms = 2400) { message.textContent = text; messageTime = ms / 1000; }
function startAtmosphere() {
  if (!audioContext) {
    const AudioContextClass = window.AudioContext;
    audioContext = new AudioContextClass();
    audioMaster = audioContext.createGain();
    audioMaster.gain.value = .16;
    audioMaster.connect(audioContext.destination);
    const filter = audioContext.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 170;
    filter.connect(audioMaster);
    for (const [frequency, volume] of [[43, .24], [57.3, .12], [86, .035]] as const) {
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();
      oscillator.type = 'sawtooth'; oscillator.frequency.value = frequency;
      gain.gain.value = volume; oscillator.connect(gain); gain.connect(filter); oscillator.start();
    }
  }
  if (audioContext.state === 'suspended') void audioContext.resume();
}
function playHorrorCue(frequency = 72, duration = 1.1) {
  if (!audioContext || audioContext.state !== 'running' || !audioMaster) return;
  const now = audioContext.currentTime;
  const oscillator = audioContext.createOscillator(), gain = audioContext.createGain();
  oscillator.type = 'triangle'; oscillator.frequency.setValueAtTime(frequency, now);
  oscillator.frequency.exponentialRampToValueAtTime(Math.max(24, frequency * .48), now + duration);
  gain.gain.setValueAtTime(.0001, now); gain.gain.exponentialRampToValueAtTime(.22, now + .06);
  gain.gain.exponentialRampToValueAtTime(.0001, now + duration);
  oscillator.connect(gain); gain.connect(audioMaster); oscillator.start(now); oscillator.stop(now + duration + .03);
}
function updateHallwayHorror(dt: number) {
  if (!chapterTransitioned || chapterComplete) return;
  const z = camera.position.z;
  if (hallwayBeat === 0 && z > 12.5) {
    hallwayBeat = 1; hallwayFlicker = 2.8; hallwayShadowTimer = 1.55;
    if (hallwayShadow) hallwayShadow.visible = true;
    playHorrorCue(58, 1.8);
    say('THE LIGHTS CUT OUT. SOMETHING IS WAITING AHEAD.', 3200);
  }
  if (hallwayBeat === 1 && z > 20.5) {
    hallwayBeat = 2; hallwayFlicker = 3.6; hallwayShadowTimer = 1.05;
    if (hallwayShadow) hallwayShadow.visible = true;
    playHorrorCue(92, 1.25);
    say('YOU HEAR FOOTSTEPS BEHIND YOU.', 3000);
  }
  if (hallwayFlicker > 0) {
    hallwayFlicker = Math.max(0, hallwayFlicker - dt);
    const pulse = Math.random() > .42 ? .38 : 1.0;
    hallwayLights.forEach((lamp, i) => { lamp.intensity = (i === 1 ? 1.05 : 1.65) * pulse; });
    hallwayBulbs.forEach((bulb, i) => { (bulb.material as THREE.MeshBasicMaterial).color.setHex(pulse < .2 ? 0x260c0a : (i === 1 ? 0xb12e25 : 0x9da7a8)); });
  } else if (hallwayLights.length) {
    hallwayLights.forEach((lamp, i) => { lamp.intensity = i === 1 ? 3.2 : 4.6; });
  }
  if (hallwayShadowTimer > 0) {
    hallwayShadowTimer = Math.max(0, hallwayShadowTimer - dt);
    if (hallwayShadowTimer === 0 && hallwayShadow) hallwayShadow.visible = false;
  }
}
function createViewmodel() {
  viewmodel = new THREE.Group();
  viewmodel.position.set(.29, -.27, -.52);
  viewmodel.rotation.set(-.04, -.08, 0);
  camera.add(viewmodel);
  // A restrained camera-attached fill keeps the weapon and gloves readable in dark rooms.
  const viewmodelFill = new THREE.PointLight(0xc8d8e4, 2.1, 4.8, 2);
  viewmodelFill.position.set(-.45, .55, -1.15);
  camera.add(viewmodelFill);

  const darkSteel = new THREE.MeshStandardMaterial({ color: 0x252a30, metalness: .78, roughness: .3 });
  const slideMat = new THREE.MeshStandardMaterial({ color: 0x454c52, metalness: .82, roughness: .24 });
  const gripMat = new THREE.MeshStandardMaterial({ color: 0x24201e, roughness: .9 });
  const gloveMat = new THREE.MeshStandardMaterial({ color: 0x343b3e, roughness: .95 });
  const seamMat = new THREE.MeshStandardMaterial({ color: 0x9b8152, metalness: .55, roughness: .5 });
  const part = (geometry: THREE.BufferGeometry, material: THREE.Material, position: THREE.Vector3, rotation = new THREE.Euler()) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.copy(position); mesh.rotation.copy(rotation); mesh.castShadow = true;
    viewmodel.add(mesh); return mesh;
  };

  // Temporary procedural sidearm silhouette; replace with a licensed rigged model later.
  part(new THREE.BoxGeometry(.16, .105, .39), slideMat, new THREE.Vector3(0, .015, -.12));
  part(new THREE.BoxGeometry(.115, .065, .28), darkSteel, new THREE.Vector3(0, .068, -.16));
  part(new THREE.CylinderGeometry(.025, .025, .25, 12), darkSteel, new THREE.Vector3(0, .055, -.43), new THREE.Euler(Math.PI / 2, 0, 0));
  part(new THREE.BoxGeometry(.12, .2, .15), gripMat, new THREE.Vector3(0, -.13, .015), new THREE.Euler(-.2, 0, 0));
  part(new THREE.BoxGeometry(.13, .025, .13), darkSteel, new THREE.Vector3(0, -.245, .035));
  part(new THREE.BoxGeometry(.035, .018, .035), seamMat, new THREE.Vector3(0, .078, -.05));
  // Simplified gloved support hand and sleeve are placeholders, not final character assets.
  part(new THREE.CapsuleGeometry(.075, .25, 4, 8), gloveMat, new THREE.Vector3(-.13, -.19, .12), new THREE.Euler(.15, 0, -.7));
  part(new THREE.CapsuleGeometry(.09, .27, 4, 8), new THREE.MeshStandardMaterial({ color: 0x252b34, roughness: 1 }), new THREE.Vector3(-.19, -.3, .29), new THREE.Euler(.15, 0, -.55));
}
function addTarget(mesh: THREE.Object3D, label: string, action: () => void) { targets.push({ mesh, label, action }); }

function updatePlayerHealth() {
  const health = document.querySelector<HTMLElement>('#player-health');
  if (health) health.textContent = '♥ ' + playerHealth;
}
function updateEnemyHealth() {
  const status = document.querySelector<HTMLElement>('#enemy-status');
  const bar = document.querySelector<HTMLElement>('#enemy-healthbar');
  if (status) status.classList.toggle('visible', enemyAwake && enemyHealth > 0);
  if (bar) bar.style.width = Math.max(0, enemyHealth / 80 * 100) + '%';
}
function wakeEnemy() {
  if (enemyAwake || enemyHealth <= 0) return;
  enemyAwake = true;
  enemyState = 'chase';
  enemyGroup.visible = true;
  updateEnemyHealth();
  say('A SHAPE MOVES BETWEEN THE DESKS.', 3200);
}
function createEnemy() {
  enemyGroup = new THREE.Group();
  const flesh = new THREE.MeshStandardMaterial({ color: 0x282b30, roughness: .98 });
  const bone = new THREE.MeshStandardMaterial({ color: 0x77736b, roughness: .9 });
  const eye = new THREE.MeshStandardMaterial({ color: 0xe04b32, emissive: 0x9d160b, emissiveIntensity: 2.2 });
  enemyVisual = new THREE.Group(); enemyGroup.add(enemyVisual);
  const part = (geometry: THREE.BufferGeometry, material: THREE.Material, p: THREE.Vector3, r = new THREE.Euler()) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.copy(p); mesh.rotation.copy(r); mesh.castShadow = true; enemyVisual.add(mesh); return mesh;
  };
  part(new THREE.CapsuleGeometry(.27, .72, 5, 9), flesh, new THREE.Vector3(0, .05, 0), new THREE.Euler(.12, 0, -.08));
  part(new THREE.SphereGeometry(.23, 12, 10), bone, new THREE.Vector3(0, .64, -.04));
  part(new THREE.SphereGeometry(.055, 8, 8), eye, new THREE.Vector3(-.095, .68, .235));
  part(new THREE.SphereGeometry(.055, 8, 8), eye, new THREE.Vector3(.095, .68, .235));
  enemyArms = []; enemyLegs = [];
  for (const side of [-1, 1]) {
    enemyArms.push(part(new THREE.CapsuleGeometry(.085, .62, 4, 7), flesh, new THREE.Vector3(side * .32, -.12, -.02), new THREE.Euler(0, 0, side * -.28)));
    enemyLegs.push(part(new THREE.CapsuleGeometry(.075, .48, 4, 7), bone, new THREE.Vector3(side * .19, -.67, -.05), new THREE.Euler(0, 0, side * .08)));
  }
  enemyGroup.visible = false;
  scene.add(enemyGroup);
  enemyBody = world.createRigidBody(rapier.RigidBodyDesc.kinematicPositionBased().setTranslation(-4.6, .95, -14.3));
  enemyCollider = world.createCollider(rapier.ColliderDesc.capsule(.55, .25).setFriction(0), enemyBody);
  enemyController = world.createCharacterController(.04);
  enemyController.setSlideEnabled(true);
  enemyController.setMaxSlopeClimbAngle(Math.PI / 4);
  enemyController.setMinSlopeSlideAngle(Math.PI / 3);
  enemyGroup.position.set(-4.6, .95, -14.3);
}
async function loadWeaponModel(): Promise<THREE.Group | null> {
  const loader = new GLTFLoader();
  try {
    const url = new URL('assets/weapons/service-pistol/service_pistol_1k.gltf', document.baseURI).href;
    const gltf = await loader.loadAsync(url);
    const pistol = gltf.scene;
    const woodenVariant = new Set([
      'service_pistol_pistol_b',
      'service_pistol_slide_b',
      'service_pistol_hammer_b',
      'service_pistol_trigger_b'
    ]);
    pistol.traverse(object => {
      if (object.name.startsWith('service_pistol_')) object.visible = woodenVariant.has(object.name);
      if (object instanceof THREE.Mesh) {
        object.castShadow = true;
        object.receiveShadow = true;
      }
    });
    pistol.rotation.y = Math.PI / 2;
    pistol.scale.setScalar(1.55);
    pistol.position.set(0, -.165, 0);
    // Replace only the six temporary gun meshes; the hand/sleeve remains until rigged arms load.
    viewmodel.children.slice(0, 6).forEach(object => { object.visible = false; });
    pistol.name = 'service-pistol-model';
    viewmodel.add(pistol);
    return pistol;
  } catch (error) {
    console.warn('The CC0 service pistol could not be loaded; using the procedural fallback.', error);
    return null;
  }
}
async function loadFpsArmsModel(pistol: THREE.Group | null) {
  try {
    const { blacksiteArmsBase64 } = await import('./assets/blacksite-arms-data');
    if (!blacksiteArmsBase64) return;
    const binary = atob(blacksiteArmsBase64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    const gltf = await new GLTFLoader().parseAsync(bytes.buffer, '');
    const arms = gltf.scene;
    arms.name = 'first-person-gloved-arms';
    arms.rotation.y = Math.PI / 2;
    arms.traverse(object => {
      if (object instanceof THREE.Mesh) {
        object.castShadow = true;
        object.receiveShadow = true;
      }
    });
    if (pistol) {
      viewmodel.remove(pistol);
      // BLACKSITE arms use +X as forward and place the right hand at the pistol-grip origin.
      // Keep the weapon's grip origin fixed while increasing its visible scale.
      // This makes the sidearm read at a proper first-person size without moving the grip pivot.
      pistol.rotation.set(0, 0, 0);
      pistol.scale.setScalar(1.55);
      pistol.position.set(.05, -.165, 0);
      arms.add(pistol);
    }
    // Replace the temporary capsule glove/sleeve with the rigged, textured glove arms.
    viewmodel.children.slice(6, 8).forEach(object => { object.visible = false; });
    viewmodel.add(arms);
  } catch (error) {
    console.warn('The licensed FPS arms could not be loaded; keeping the placeholder hands.', error);
  }
}
async function loadEnemyModel() {
  const loader = new GLTFLoader();
  try {
    const gltf = await loader.loadAsync(new URL('./assets/scary-monster-animated.glb', import.meta.url).href);
    const model = gltf.scene;
    const bounds = new THREE.Box3().setFromObject(model);
    const height = Math.max(.001, bounds.max.y - bounds.min.y);
    const scale = 1.72 / height;
    model.scale.setScalar(scale);
    model.position.y = -((bounds.min.y + bounds.max.y) * .5) * scale;
    model.traverse(object => {
      if (object instanceof THREE.Mesh) {
        object.castShadow = true;
        object.receiveShadow = true;
      }
    });
    enemyVisual.clear();
    enemyVisual.add(model);
    enemyMixer = new THREE.AnimationMixer(model);
    enemyActions.clear();
    for (const clip of gltf.animations) {
      const action = enemyMixer.clipAction(clip);
      action.enabled = true;
      enemyActions.set(clip.name.toLowerCase(), action);
    }
    enemyArms = [];
    enemyLegs = [];
    enemyWalkAction = enemyActions.get('zombie-walk') ?? enemyActions.get('walk') ?? null;
    enemyUsesRiggedModel = true;
    playEnemyAnimation('idle-subtle', .15);
  } catch (error) {
    console.warn('The CC0 creature could not be loaded; using the procedural fallback.', error);
  }
}
function playEnemyAnimation(name: string, fade = .18, once = false) {
  const next = enemyActions.get(name);
  if (!next) return null;
  if (enemyCurrentClip === name) {
    // A one-shot attack must restart for every new attack cycle; returning the
    // finished action here leaves later attacks with no visible punch.
    if (once) {
      next.stop();
      next.reset();
      next.enabled = true;
      next.setLoop(THREE.LoopOnce, 1);
      next.clampWhenFinished = true;
      next.play();
    }
    return next;
  }
  const previous = enemyActions.get(enemyCurrentClip);
  next.reset();
  next.enabled = true;
  next.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, once ? 1 : Infinity);
  next.clampWhenFinished = once;
  next.fadeIn(fade).play();
  if (previous) previous.fadeOut(fade);
  enemyCurrentClip = name;
  return next;
}
function damageEnemy(amount: number) {
  if (enemyHealth <= 0) return;
  wakeEnemy();
  enemyHealth = Math.max(0, enemyHealth - amount);
  enemyGroup.traverse(object => {
    if (object instanceof THREE.Mesh) {
      const material = object.material;
      if (material instanceof THREE.MeshStandardMaterial) {
        material.emissive.setHex(0x66140c);
        material.emissiveIntensity = .8;
        setTimeout(() => { material.emissive.setHex(0x000000); material.emissiveIntensity = 1; }, 110);
      }
    }
  });
  updateEnemyHealth();
  if (enemyHealth <= 0) {
    enemyAwake = false;
    enemyState = 'dead';
    enemyAttackAnim = 0;
    enemyDeathTimer = 1.35;
    if (enemyUsesRiggedModel) {
      const deathAction = playEnemyAnimation('death-d', .06, true);
      if (deathAction) {
        deathAction.timeScale = deathAction.getClip().duration / enemyDeathTimer;
        deathAction.setEffectiveWeight(1);
      } else {
        enemyUsesRiggedModel = false;
      }
    }
    if (!enemyUsesRiggedModel) enemyVisual.scale.set(1, 1, 1);
    say('TARGET DOWN.', 1600);
    objective.textContent = 'Reach the classroom door.';
  } else {
    say('HIT — ' + enemyHealth + ' REMAINING', 650);
  }
}
function damagePlayer(amount: number) {
  if (gameOver) return;
  playerHealth = Math.max(0, playerHealth - amount);
  updatePlayerHealth();
  say('IT TOUCHED YOU.', 750);
  if (playerHealth <= 0) {
    gameOver = true; started = false;
    document.querySelector<HTMLElement>('#death-screen')?.classList.remove('hidden');
    document.exitPointerLock?.();
  }
}
function updateEnemy(dt: number) {
  enemyAnimTime += dt;
  enemyMixer?.update(dt);
  if (enemyState === 'dead') {
    enemyDeathTimer = Math.max(0, enemyDeathTimer - dt);
    if (!enemyUsesRiggedModel) {
      const fall = Math.max(.02, enemyDeathTimer / 1.35);
      enemyVisual.scale.set(1, fall, 1);
      enemyVisual.rotation.z = (1 - fall) * .95;
    }
    if (enemyDeathTimer <= 0) {
      enemyGroup.visible = false;
      enemyState = 'dormant';
      enemyVisual.scale.set(1, 1, 1);
      enemyVisual.rotation.set(0, 0, 0);
    }
    return;
  }
  if (!enemyAwake || enemyHealth <= 0 || gameOver) return;
  const p = enemyBody.translation();
  const dx = camera.position.x - p.x, dz = camera.position.z - p.z;
  const distance = Math.hypot(dx, dz);
  enemyAttackCooldown = Math.max(0, enemyAttackCooldown - dt);
  if (enemyState === 'attack') {
    enemyAttackAnim = Math.max(0, enemyAttackAnim - dt);
    // The punch has a visible wind-up; damage is applied once at the impact frame.
    if (!enemyAttackHitDone && enemyAttackAnim <= .42) {
      enemyAttackHitDone = true;
      const targetDistance = Math.hypot(camera.position.x - enemyBody.translation().x, camera.position.z - enemyBody.translation().z);
      if (targetDistance <= 1.72) damagePlayer(12);
      else say('THE CREATURE MISSES.', 550);
    }
    if (enemyAttackAnim <= 0) enemyState = distance <= 1.55 ? 'idle' : 'chase';
  }
  if (enemyState !== 'attack' && distance > 1.42) {
    enemyState = 'chase';
    const speed = 1.38;
    enemyController.computeColliderMovement(enemyCollider, {
      x: dx / Math.max(distance, .001) * speed * dt, y: -7 * dt,
      z: dz / Math.max(distance, .001) * speed * dt
    });
    const delta = enemyController.computedMovement();
    const next = { x: p.x + delta.x, y: p.y + delta.y, z: p.z + delta.z };
    enemyActualSpeed = Math.hypot(delta.x, delta.z) / Math.max(dt, .0001);
    if (enemyWalkAction) enemyWalkAction.timeScale = THREE.MathUtils.clamp(enemyActualSpeed / 1.2, .55, 1.45);
    enemyBody.setNextKinematicTranslation(next);
    enemyGroup.position.set(next.x, next.y, next.z);
  } else if (enemyState !== 'attack' && distance <= 1.55 && enemyAttackCooldown <= 0) {
    enemyAttackCooldown = 1.35;
    enemyAttackAnim = .72;
    enemyAttackHitDone = false;
    enemyState = 'attack';
  }
  if (enemyState !== 'attack' && distance <= 1.55 && enemyAttackCooldown > 0) enemyState = 'idle';
  if (enemyUsesRiggedModel) {
    if (enemyState === 'chase') playEnemyAnimation(enemyActions.has('zombie-walk') ? 'zombie-walk' : 'walk');
    else if (enemyState === 'attack') {
      const attackAction = playEnemyAnimation('punch-cross', .08, true);
      if (attackAction) attackAction.timeScale = attackAction.getClip().duration / .72;
    }
    else playEnemyAnimation('idle-subtle');
  } else {
    const gait = enemyState === 'chase' ? Math.sin(enemyAnimTime * 10) : Math.sin(enemyAnimTime * 2.2) * .12;
    enemyArms.forEach((arm, i) => { arm.rotation.x = enemyState === 'attack' ? -.95 : gait * (i === 0 ? 1 : -1) * .55; arm.rotation.z = (i === 0 ? -.28 : .28) + (enemyState === 'attack' ? (i === 0 ? -.45 : .45) : 0); });
    enemyLegs.forEach((leg, i) => { leg.rotation.x = enemyState === 'chase' ? gait * (i === 0 ? -1 : 1) * .5 : 0; });
    enemyVisual.rotation.z = enemyState === 'attack' ? -.08 : Math.sin(enemyAnimTime * 2.5) * .025;
    enemyVisual.scale.y = enemyState === 'attack' ? .9 : 1;
  }
  enemyGroup.lookAt(camera.position.x, enemyGroup.position.y + .25, camera.position.z);
}

async function buildWorld() {
  const rapierModule = await import('@dimforge/rapier3d-compat');
  rapier = rapierModule.default;
  await rapier.init();
  world = new rapier.World({ x: 0, y: -18, z: 0 });
  world.timestep = 1 / 60;
  controller = world.createCharacterController(.06);
  controller.setSlideEnabled(true);
  controller.setMaxSlopeClimbAngle(Math.PI / 4);
  controller.setMinSlopeSlideAngle(Math.PI / 3);
  scene.add(camera);
  createViewmodel();
  createEnemy();
  const [, pistolModel] = await Promise.all([loadEnemyModel(), loadWeaponModel()]);
  await loadFpsArmsModel(pistolModel);
  scene.add(new THREE.HemisphereLight(0xc2d2df, 0x343039, 2.15));
  const sun = new THREE.DirectionalLight(0xb5c6d6, 2.0);
  sun.position.set(-5, 9, 4); sun.intensity = 2.35; sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -18; sun.shadow.camera.right = 18;
  sun.shadow.camera.top = 18; sun.shadow.camera.bottom = -18;
  sun.shadow.bias = -.00025; scene.add(sun);

  const floor = polyHavenMaterial('floor', 0xffffff, 4, 4);
  const wall = polyHavenMaterial('wall', 0xdedbd4, 2.5, 1.5);
  const dark = textured(0x55545a, '#24252a', '#65636a', .92, 0, 39);
  const wood = textured(0x8c7158, '#49382b', '#b38b60', .82, 0, 53);
  const metal = textured(0x737b80, '#30363d', '#879096', .42, .62, 67);
  const trim = mat(0x292b30, .72, .18);
  const stained = mat(0x3b302d, .95);
  const coldGlass = new THREE.MeshPhysicalMaterial({ color: 0x71838a, roughness: .18, metalness: .12, transparent: true, opacity: .24 });
  box('Classroom floor', new THREE.Vector3(0, -.2, -5), new THREE.Vector3(14, .4, 24), floor);
  box('Ceiling', new THREE.Vector3(0, 4.1, -5), new THREE.Vector3(14, .3, 24), textured(0x77777a, '#393a3d', '#77777a', .94, 0, 41));
  box('Back wall', new THREE.Vector3(0, 2, -17), new THREE.Vector3(14, 4.2, .35), wall);
  box('Left wall', new THREE.Vector3(-7, 2, -5), new THREE.Vector3(.35, 4.2, 24), wall);
  box('Right wall', new THREE.Vector3(7, 2, -5), new THREE.Vector3(.35, 4.2, 24), wall);
  box('Front wall L', new THREE.Vector3(-4.8, 2, 7), new THREE.Vector3(4.4, 4.2, .35), wall);
  box('Front wall R', new THREE.Vector3(4.8, 2, 7), new THREE.Vector3(4.4, 4.2, .35), wall);
  // Connected school corridor beyond the classroom threshold.
  box('Hallway floor', new THREE.Vector3(0, -.2, 19), new THREE.Vector3(5.2, .4, 26), floor);
  box('Hallway ceiling', new THREE.Vector3(0, 4.1, 19), new THREE.Vector3(5.2, .3, 26), dark);
  box('Hallway left wall', new THREE.Vector3(-2.65, 2, 19), new THREE.Vector3(.3, 4.2, 26), wall);
  box('Hallway right wall', new THREE.Vector3(2.65, 2, 19), new THREE.Vector3(.3, 4.2, 26), wall);
  box('Hallway end wall', new THREE.Vector3(0, 2, 32), new THREE.Vector3(5.2, 4.2, .3), wall);
  hallwayLights = []; hallwayBulbs = [];
  for (const z of [10, 16, 22, 28]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(1.6, .05, .18), new THREE.MeshBasicMaterial({ color: z === 16 ? 0xb12e25 : 0x9da7a8 }));
    strip.position.set(0, 3.82, z); scene.add(strip);
    const corridorLamp = new THREE.PointLight(z === 16 ? 0xe34b3b : 0xc3d5dc, z === 16 ? 3.2 : 4.6, 14, 2);
    corridorLamp.position.set(0, 3.5, z); scene.add(corridorLamp); hallwayLights.push(corridorLamp);
    hallwayBulbs.push(strip);
  }
  box('Stairwell marker', new THREE.Vector3(0, 2.65, 31.78), new THREE.Vector3(2.1, .65, .08), mat(0x171d1d), false);
  hallwayShadow = new THREE.Group();
  const shadowBody = new THREE.Mesh(new THREE.CapsuleGeometry(.28, 1.25, 4, 7), new THREE.MeshBasicMaterial({ color: 0x030405 }));
  shadowBody.position.y = 1.05; hallwayShadow.add(shadowBody);
  const shadowEyes = new THREE.Mesh(new THREE.BoxGeometry(.19, .035, .025), new THREE.MeshBasicMaterial({ color: 0x7c241b }));
  shadowEyes.position.set(0, 1.55, .22); hallwayShadow.add(shadowEyes);
  hallwayShadow.position.set(0, .05, 28.4); hallwayShadow.rotation.y = Math.PI; hallwayShadow.visible = false; scene.add(hallwayShadow);

  const board = box('Chalkboard', new THREE.Vector3(0, 2.65, -16.7), new THREE.Vector3(5.6, 1.25, .08), mat(0x14221f), false);
  const canvas = document.createElement('canvas'); canvas.width = 1024; canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#172521'; ctx.fillRect(0, 0, 1024, 256);
  ctx.fillStyle = '#d8d2bc'; ctx.font = 'bold 66px Georgia'; ctx.fillText('THE BODY REMEMBERS', 48, 112);
  ctx.font = 'italic 40px Georgia'; ctx.fillText('even when the mind refuses.', 50, 182);
  board.material = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(canvas) });

  for (let row = 0; row < 3; row++) for (let col = 0; col < 4; col++) {
    const x = -4.5 + col * 3, z = 1 - row * 4;
    box('Student desk', new THREE.Vector3(x, 1.05, z), new THREE.Vector3(1.7, .16, 1.05), wood);
    for (const dx of [-.68, .68]) for (const dz of [-.38, .38])
      box('Desk leg', new THREE.Vector3(x + dx, .52, z + dz), new THREE.Vector3(.08, 1, .08), metal);
    box('Chair seat', new THREE.Vector3(x, .55, z + 1.15), new THREE.Vector3(.9, .12, .8), mat(0x343b43));
  }
  box('Teacher table', new THREE.Vector3(0, .85, -12.5), new THREE.Vector3(3.5, .18, 1.25), wood);
  box('Teacher table support', new THREE.Vector3(0, .4, -12.5), new THREE.Vector3(3.2, .7, .12), metal);
  // Architectural trim, wall protection rails and neglected classroom details.
  for (const x of [-6.72, 6.72]) {
    box('Wall baseboard', new THREE.Vector3(x, .18, -5), new THREE.Vector3(.08, .28, 23.4), trim, false);
    box('Wall dado rail', new THREE.Vector3(x, 1.18, -5), new THREE.Vector3(.07, .09, 23.4), trim, false);
  }
  for (const z of [-16.72, 6.72]) {
    box('Wall baseboard', new THREE.Vector3(0, .18, z), new THREE.Vector3(13.3, .28, .07), trim, false);
  }
  // Scuffed, stained ceiling panels and a few abandoned classroom objects.
  for (const z of [-13, -7, -1, 5]) {
    box('Ceiling cross beam', new THREE.Vector3(0, 3.88, z), new THREE.Vector3(13.4, .12, .12), trim, false);
  }
  for (const [x, z] of [[-5.4, -2.2], [5.2, -10.4], [3.9, 2.2]] as const) {
    const book = box('Forgotten exercise book', new THREE.Vector3(x, 1.17, z), new THREE.Vector3(.42, .055, .3), mat(0x66514a), false);
    book.rotation.y = .22;
    const paper = box('Loose paper', new THREE.Vector3(x + .28, 1.18, z + .12), new THREE.Vector3(.32, .012, .23), mat(0xb9b19e), false);
    paper.rotation.y = -.3;
  }
  // Narrow, dirty window panes add depth and a cold exterior light source.
  for (const z of [-12, -7, -2, 3]) {
    box('Window frame', new THREE.Vector3(-6.78, 2.55, z), new THREE.Vector3(.12, 1.65, 2.2), trim, false);
    box('Frosted window glass', new THREE.Vector3(-6.7, 2.55, z), new THREE.Vector3(.025, 1.42, 1.94), coldGlass, false);
    box('Window mullion', new THREE.Vector3(-6.66, 2.55, z), new THREE.Vector3(.05, 1.48, .07), trim, false);
    box('Window sill', new THREE.Vector3(-6.59, 1.72, z), new THREE.Vector3(.32, .09, 2.18), stained, false);
  }
  for (const z of [3, -3, -9, -14]) {
    const fixture = new THREE.Mesh(new THREE.BoxGeometry(2.5, .08, .25), new THREE.MeshBasicMaterial({ color: 0xc4d2d0 }));
    fixture.position.set(0, 3.85, z); scene.add(fixture); light(0xb9d3dc, 4.8, 0, 3.55, z, 14);
  }
  light(0xc33b31, 3.2, -6.4, 2.8, 5.8, 11);
  // Classroom practicals: overlapping pools of warm/cold light prevent the playable room crushing to black.
  light(0xffd7a0, 7.0, -2.8, 3.35, -13.0, 13);
  light(0xd6e5ef, 6.0, 2.8, 3.35, -6.0, 13);
  light(0xffd7a0, 6.5, -2.0, 3.35, 1.0, 13);
  light(0x9ab8d0, 2.8, -5.8, 2.8, -5.0, 10);

  const door = box('Classroom door', new THREE.Vector3(0, 1.55, 6.77), new THREE.Vector3(1.7, 3.1, .16), mat(0x49372e), false);
  doorBody = world.createRigidBody(rapier.RigidBodyDesc.fixed().setTranslation(0, 1.55, 6.77));
  world.createCollider(rapier.ColliderDesc.cuboid(.85, 1.55, .08), doorBody);
  const handle = new THREE.Mesh(new THREE.SphereGeometry(.07, 12, 8), new THREE.MeshStandardMaterial({ color: 0xc2a15e, metalness: .8, roughness: .25 }));
  handle.position.set(.58, 1.5, 6.65); scene.add(handle);
  addTarget(door, 'E — OPEN CLASSROOM DOOR', () => {
    if (!hasKey) { say('LOCKED. FIND THE BASEMENT KEY.'); return; }
    if (!doorOpen) {
      doorOpen = true;
      if (doorBody) { world.removeRigidBody(doorBody); doorBody = null; }
      door.rotation.y = -.95; door.position.x = -.78; handle.position.set(-.25, 1.5, 6.55);
      say('THE HALLWAY IS NOT WHERE IT SHOULD BE.', 3600);
      objective.textContent = 'Enter the hallway.';
    }
  });

  const key = new THREE.Mesh(new THREE.TorusGeometry(.16, .035, 8, 24), new THREE.MeshStandardMaterial({ color: 0xd0ad62, metalness: .8, roughness: .25 }));
  key.rotation.x = Math.PI / 2; key.position.set(1.4, .22, -11.2); scene.add(key);
  addTarget(key, 'E — TAKE THE BRASS KEY', () => {
    if (key.visible) { key.visible = false; hasKey = true; say('A key. The label reads: BASEMENT.', 3000); objective.textContent = 'Unlock the classroom door. Something is following you.'; wakeEnemy(); }
  });

  const sigil = new THREE.Mesh(new THREE.TorusGeometry(.34, .055, 10, 40), new THREE.MeshStandardMaterial({ color: 0xc6a24e, emissive: 0x3a2407 }));
  sigil.position.set(5.9, 2.7, -16.72); scene.add(sigil);
  for (let i = 0; i < 8; i++) {
    const ray = new THREE.Mesh(new THREE.BoxGeometry(.06, .32, .05), mat(0xc6a24e));
    ray.position.set(5.9 + Math.cos(i * Math.PI / 4) * .55, 2.7 + Math.sin(i * Math.PI / 4) * .55, -16.7);
    ray.rotation.z = i * Math.PI / 4; scene.add(ray);
  }

  // Human-scale player capsule: 1.88 m total height, grounded at floor level.
  body = world.createRigidBody(rapier.RigidBodyDesc.kinematicPositionBased().setTranslation(0, .96, 5.2));
  collider = world.createCollider(rapier.ColliderDesc.capsule(.62, .32).setFriction(0), body);
  // Eye height is measured from the capsule centre, not from the floor.
  camera.position.set(0, 1.70, 5.2);
  loading.style.opacity = '0'; setTimeout(() => loading.remove(), 900);
}
function nearestTarget(): Target | null {
  raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);
  let best: Target | null = null, nearest = 2.6;
  for (const target of targets) {
    if (!target.mesh.visible) continue;
    const hit = raycaster.ray.intersectBox(new THREE.Box3().setFromObject(target.mesh), new THREE.Vector3());
    if (hit) { const d = camera.position.distanceTo(hit); if (d < nearest) { nearest = d; best = target; } }
  }
  return best;
}
function interact() { const target = nearestTarget(); target ? target.action() : say('NOTHING WITHIN REACH.', 900); }
function updateAmmo() { document.querySelector('#ammo')!.textContent = ammo + ' / ' + reserveAmmo; }
function isViewmodelObject(object: THREE.Object3D): boolean {
  let current: THREE.Object3D | null = object;
  while (current) {
    if (current === viewmodel) return true;
    current = current.parent;
  }
  return false;
}
function shoot() {
  if (!started || gameOver || reloading || shotCooldown > 0) return;
  if (ammo <= 0) { say('EMPTY. RELOAD WITH R.', 900); return; }
  ammo--; updateAmmo(); shotCooldown = .24; recoil = Math.min(recoil + .11, .2); say('BANG', 180);
  const flash = new THREE.PointLight(0xffc27a, 8, 4);
  flash.position.copy(camera.position).add(camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(.7));
  scene.add(flash); setTimeout(() => scene.remove(flash), 55);
  // The nearest visible scene intersection decides whether the shot hits the creature or scenery.
  raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);
  const hits = raycaster.intersectObjects(scene.children, true);
  const hit = hits.find(h => !isViewmodelObject(h.object));
  if (hit && hit.distance < 35) {
    let object: THREE.Object3D | null = hit.object;
    while (object && object !== enemyGroup) object = object.parent;
    if (object === enemyGroup && enemyAwake) damageEnemy(25);
    const mark = new THREE.Mesh(new THREE.SphereGeometry(.025, 6, 6), new THREE.MeshBasicMaterial({ color: 0xd8a76b }));
    mark.position.copy(hit.point); mark.quaternion.copy(camera.quaternion); scene.add(mark);
    setTimeout(() => { scene.remove(mark); mark.geometry.dispose(); (mark.material as THREE.Material).dispose(); }, 1800);
  }
}
function reload() {
  if (!started || gameOver || reloading || ammo === 9 || reserveAmmo <= 0) return;
  reloading = true; say('RELOADING…', 1400);
  setTimeout(() => {
    const needed = 9 - ammo, loaded = Math.min(needed, reserveAmmo);
    ammo += loaded; reserveAmmo -= loaded; reloading = false; updateAmmo(); say('READY.', 650);
  }, 1350);
}
function setLook(dx: number, dy: number) {
  yaw -= dx * .0022; pitch = THREE.MathUtils.clamp(pitch - dy * .0022, -1.35, 1.35);
  camera.rotation.set(pitch, yaw, 0);
}
function move(dt: number) {
  const forward = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
  const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
  let x = moveX, z = -moveY;
  if (keys.has('KeyW') || keys.has('ArrowUp')) z++;
  if (keys.has('KeyS') || keys.has('ArrowDown')) z--;
  if (keys.has('KeyD') || keys.has('ArrowRight')) x++;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) x--;
  const direction = right.multiplyScalar(x).add(forward.multiplyScalar(z));
  if (direction.lengthSq() > 1) direction.normalize();
  const speed = keys.has('ShiftLeft') ? 5.2 : 3.35;
  const requestedX = direction.x * speed * dt;
  const requestedZ = direction.z * speed * dt;
  const requestedHorizontal = Math.hypot(requestedX, requestedZ);
  controller.computeColliderMovement(collider, { x: requestedX, y: -7 * dt, z: requestedZ });
  const delta = controller.computedMovement(), p = body.translation();
  const resolvedHorizontal = Math.hypot(delta.x, delta.z);
  // Detect nearby geometry in front of the player, where the long viewmodel extends
  // beyond the character capsule. A horizontal probe avoids false triggers from looking down.
  const weaponProbeOrigin = camera.position.clone().add(new THREE.Vector3(0, -.12, 0));
  const weaponProbeDirection = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw)).normalize();
  weaponProbeRaycaster.set(weaponProbeOrigin, weaponProbeDirection);
  weaponProbeRaycaster.near = 0;
  weaponProbeRaycaster.far = 1.45;
  const weaponObstruction = weaponProbeRaycaster.intersectObjects(scene.children, true).find(hit => !isViewmodelObject(hit.object));
  const proximityBlend = weaponObstruction
    ? THREE.MathUtils.clamp((1.35 - weaponObstruction.distance) / .72, 0, 1)
    : 0;
  const movementBlocked = requestedHorizontal > .035 && resolvedHorizontal + .025 < requestedHorizontal;
  weaponObstacleTarget = Math.max(proximityBlend, movementBlocked ? .65 : 0);
  const next = { x: p.x + delta.x, y: p.y + delta.y, z: p.z + delta.z };
  body.setNextKinematicTranslation(next);
  camera.position.set(next.x, next.y + .74, next.z);
}
function updateChapterProgress(dt: number) {
  if (doorOpen && !chapterTransitioned && camera.position.z > 9.2) {
    chapterTransitioned = true;
    objective.textContent = 'Follow the emergency lights to the stairwell.';
    say('THE HALLWAY STRETCHES FAR BEYOND THE SCHOOL.', 3600);
  }
  updateHallwayHorror(dt);
  if (chapterTransitioned && !chapterComplete && camera.position.z > 29.8) {
    chapterComplete = true; started = false;
    document.querySelector<HTMLElement>('#chapter-complete')?.classList.remove('hidden');
    document.exitPointerLock?.();
  }
}
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), .05);
  if (started && !gameOver) {
    move(dt); updateEnemy(dt); updateChapterProgress(dt); const target = nearestTarget(); hint.textContent = target?.label ?? '';
    shotCooldown = Math.max(0, shotCooldown - dt);
    recoil = THREE.MathUtils.damp(recoil, 0, 13, dt);
    const moving = Math.min(1, Math.hypot(moveX, moveY) + (keys.has('KeyW') || keys.has('KeyA') || keys.has('KeyS') || keys.has('KeyD') ? .5 : 0));
    const t = clock.elapsedTime;
    weaponObstacleBlend = THREE.MathUtils.damp(weaponObstacleBlend, weaponObstacleTarget, weaponObstacleTarget ? 11 : 6, dt);
    viewmodel.position.y = -.31 - weaponObstacleBlend * .25 + Math.sin(t * 9) * .008 * moving - recoil * .45;
    viewmodel.position.x = .34 + weaponObstacleBlend * .035 + Math.cos(t * 4.5) * .006 * moving;
    // Pull the complete weapon-and-arms assembly back toward the camera before it reaches a wall.
    viewmodel.position.z = -.52 + weaponObstacleBlend * .48;
    viewmodel.rotation.x = -.04 - weaponObstacleBlend * .32 - recoil * 1.8;
    if (messageTime > 0) { messageTime -= dt; if (messageTime <= 0) message.textContent = ''; }
    world.step();
    if (enemyAwake) { const ep = enemyBody.translation(); enemyGroup.position.set(ep.x, ep.y, ep.z); }
  }
  renderer.render(scene, camera);
}

window.addEventListener('keydown', e => {
  keys.add(e.code);
  if (e.code === 'KeyE') interact();
  if (e.code === 'KeyR') reload();
});
window.addEventListener('keyup', e => keys.delete(e.code));
renderer.domElement.addEventListener('click', () => {
  if (started && matchMedia('(pointer:fine)').matches) renderer.domElement.requestPointerLock?.();
});
document.addEventListener('mousemove', e => {
  if (document.pointerLockElement === renderer.domElement) setLook(e.movementX, e.movementY);
});
renderer.domElement.addEventListener('pointerdown', e => {
  if (started && matchMedia('(pointer:fine)').matches && document.pointerLockElement === renderer.domElement && e.button === 0) shoot();
});
window.addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight); renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
});
let worldLoading = false;
let gameLoopStarted = false;
document.querySelector<HTMLButtonElement>('#start-button')!.addEventListener('click', async () => {
  if (worldLoading) return;
  const startButton = document.querySelector<HTMLButtonElement>('#start-button')!;
  if (!gameLoopStarted) {
    worldLoading = true;
    startButton.disabled = true;
    startButton.textContent = 'RECONSTRUCTING…';
    loading.classList.remove('hidden');
    try {
      await buildWorld();
      loading.classList.add('hidden');
      animate();
      gameLoopStarted = true;
    } catch (error) {
      console.error('Failed to initialise the game:', error);
      loading.innerHTML = '<strong>LOAD ERROR</strong><p>THE DREAM COULD NOT BE RECONSTRUCTED. RELOAD TO TRY AGAIN.</p>';
      loading.classList.remove('hidden');
      startButton.disabled = false;
      startButton.textContent = 'RETRY';
      worldLoading = false;
      return;
    }
    worldLoading = false;
  }
  started = true;
  startAtmosphere();
  startScreen.classList.add('hidden');
  hud.classList.remove('hidden');
  say('102°F. THE BELL RINGS. CLASS IS NOT OVER.', 4200);
  if (matchMedia('(pointer:fine)').matches) renderer.domElement.requestPointerLock?.();
});
document.querySelector<HTMLButtonElement>('#fire-button')!.addEventListener('pointerdown', e => { e.preventDefault(); shoot(); });
document.querySelector<HTMLButtonElement>('#use-button')!.addEventListener('pointerdown', e => { e.preventDefault(); interact(); });
document.querySelector<HTMLButtonElement>('#reload-button')!.addEventListener('pointerdown', e => { e.preventDefault(); reload(); });

const moveZone = document.querySelector<HTMLDivElement>('#move-zone')!;
const moveStick = document.querySelector<HTMLDivElement>('#move-stick')!;
moveZone.addEventListener('pointerdown', e => { movePointer = e.pointerId; moveZone.setPointerCapture(e.pointerId); moveStickAt(e); });
moveZone.addEventListener('pointermove', e => { if (e.pointerId === movePointer) moveStickAt(e); });
function moveStickAt(e: PointerEvent) {
  const r = moveZone.getBoundingClientRect(), dx = e.clientX - r.left - r.width / 2, dy = e.clientY - r.top - r.height / 2;
  const len = Math.min(38, Math.hypot(dx, dy)), a = Math.atan2(dy, dx), sx = Math.cos(a) * len, sy = Math.sin(a) * len;
  moveStick.style.transform = 'translate(' + sx + 'px,' + sy + 'px)'; moveX = sx / 38; moveY = sy / 38;
}
function releaseMove(e: PointerEvent) {
  if (e.pointerId !== movePointer) return;
  movePointer = null; moveX = moveY = 0; moveStick.style.transform = 'translate(0,0)';
}
moveZone.addEventListener('pointerup', releaseMove); moveZone.addEventListener('pointercancel', releaseMove);
const lookZone = document.querySelector<HTMLDivElement>('#look-zone')!;
lookZone.addEventListener('pointerdown', e => { lookPointer = e.pointerId; lastLookX = e.clientX; lastLookY = e.clientY; lookZone.setPointerCapture(e.pointerId); });
lookZone.addEventListener('pointermove', e => {
  if (e.pointerId !== lookPointer) return;
  setLook(e.clientX - lastLookX, e.clientY - lastLookY); lastLookX = e.clientX; lastLookY = e.clientY;
});
function releaseLook(e: PointerEvent) { if (e.pointerId === lookPointer) lookPointer = null; }
lookZone.addEventListener('pointerup', releaseLook); lookZone.addEventListener('pointercancel', releaseLook);

// Keep the title screen lightweight; physics and the game world load only after the player's start gesture.
loading.classList.add('hidden');
hud.classList.remove('hidden');
startScreen.classList.remove('hidden');