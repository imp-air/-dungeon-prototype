// PSX Fantasy 3D player renderer. Draws to an offscreen WebGL canvas,
// which is composited into the existing 2D game canvas so dungeon lighting
// and all existing gameplay rendering continue to work.
export async function createPlayer3D() {
  const THREE = await import("https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js");
  const { GLTFLoader } = await import("https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/loaders/GLTFLoader.js");

  const canvas = document.createElement("canvas");
  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    preserveDrawingBuffer: true,
    powerPreference: "low-power"
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xdce6ff, 0x554535, 2.0));
  const keyLight = new THREE.DirectionalLight(0xffe2b4, 2.2);
  keyLight.position.set(-3, 7, 6);
  scene.add(keyLight);
  const fillLight = new THREE.DirectionalLight(0x9baed0, 0.7);
  fillLight.position.set(4, 2, -4);
  scene.add(fillLight);

  let width = window.innerWidth;
  let height = window.innerHeight;
  const camera = new THREE.OrthographicCamera(-width / 2, width / 2, height / 2, -height / 2, 0.1, 100);
  camera.position.set(0, 0, 30);
  camera.lookAt(0, 0, 0);
  renderer.setSize(width, height, false);

  let actor = null;
  let mixer = null;
  let actions = {};
  let currentAction = null;
  let ready = false;
  let currentFacing = { x: 0, y: 1 };

  const loader = new GLTFLoader();
  const gltf = await new Promise((resolve, reject) => {
    loader.load(
      "./assets/psxFantasy/Characters/Knight/FX_Knight.glb",
      resolve,
      undefined,
      reject
    );
  });

  actor = new THREE.Group();
  const model = gltf.scene;
  const bounds = new THREE.Box3().setFromObject(model);
  const center = bounds.getCenter(new THREE.Vector3());
  const size = bounds.getSize(new THREE.Vector3());
  const targetHeight = 82;
  const scale = targetHeight / Math.max(size.y, 0.001);
  model.scale.setScalar(scale);
  model.position.set(-center.x * scale, -bounds.min.y * scale, -center.z * scale);
  model.traverse(object => {
    if (!object.isMesh) return;
    object.frustumCulled = false;
    if (object.material) {
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of materials) material.side = THREE.DoubleSide;
    }
  });
  actor.add(model);
  scene.add(actor);

  mixer = new THREE.AnimationMixer(model);
  for (const clip of gltf.animations) {
    actions[clip.name.toLowerCase()] = mixer.clipAction(clip);
  }

  function play(name) {
    const next = actions[name.toLowerCase()] || actions.idle;
    if (!next || next === currentAction) return;
    next.reset();
    next.enabled = true;
    next.setEffectiveTimeScale(1);
    next.setEffectiveWeight(1);
    next.fadeIn(0.12);
    if (currentAction) currentAction.fadeOut(0.12);
    next.play();
    currentAction = next;
  }
  play("Idle");
  ready = true;

  function resize(w, h, pixelRatio) {
    width = w;
    height = h;
    renderer.setPixelRatio(Math.min(pixelRatio || 1, 1.5));
    renderer.setSize(width, height, false);
    camera.left = -width / 2;
    camera.right = width / 2;
    camera.top = height / 2;
    camera.bottom = -height / 2;
    camera.updateProjectionMatrix();
  }

  function update(point, delta, state, facing) {
    if (!ready) return;
    if (facing) currentFacing = facing;
    actor.position.set(point.x - width / 2, height / 2 - point.y, 0);

    // The sample character has one rigged model; rotate it toward the
    // current isometric movement/attack direction.
    const screenX = currentFacing.x - currentFacing.y;
    const screenY = (currentFacing.x + currentFacing.y) * 0.5;
    actor.rotation.y = Math.atan2(screenX, Math.max(0.001, -screenY));

    play(state || "Idle");
    mixer.update(Math.min(Math.max(delta || 0, 0), 0.05));
    renderer.render(scene, camera);
  }

  return { canvas, ready, resize, update };
}
