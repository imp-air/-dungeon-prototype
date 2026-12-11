// Layered isometric tavern renderer.
// Coordinates and draw order come directly from assets/tavern_iso/tavern_iso.json.

// Temporarily hidden until the staircase and wall opening are redesigned.
// Source art stays in the asset pack so the feature can be restored later.
export const TEMPORARILY_HIDDEN_TAVERN_LAYERS = Object.freeze([
  "stairs_up",
  "stairs_opening",
  "rooms_sign"
]);

export function filterTavernLayers(layers) {
  const hidden = new Set(TEMPORARILY_HIDDEN_TAVERN_LAYERS);
  return layers.filter(layer => !hidden.has(layer.name));
}

export function partitionTavernObjectLayers(layers, playerX, playerY) {
  const playerDepth = playerX + playerY;
  const behind = [];
  const inFront = [];
  for (const layer of layers) {
    const footprint = layer.footprint;
    if (!footprint || footprint.length !== 4) {
      inFront.push(layer);
      continue;
    }
    const objectDepth = (footprint[0] + footprint[1] + footprint[2] + footprint[3]) / 2;
    (objectDepth < playerDepth ? behind : inFront).push(layer);
  }
  return { behind, inFront };
}

export function createTavernLayerRenderer({ ctx, screenPoint, getPlayerPosition, onLoad, onError }) {
  let manifest = null;
  let loadedLayers = [];
  let lightingLayers = null;
  let loadPromise = null;

  function drawLayer(layer) {
    const image = layer.image;
    if (!image || !image.complete || !image.naturalWidth) return;
    const anchor = screenPoint(0, 0);
    const scale = 0.5;
    const left = anchor.x - manifest.origin[0] * scale + layer.x * scale;
    const top = anchor.y - manifest.origin[1] * scale + layer.y * scale;
    ctx.drawImage(image, left, top, layer.w * scale, layer.h * scale);
  }

  async function load() {
    if (loadPromise) return loadPromise;
    loadPromise = (async () => {
      try {
        const response = await fetch(new URL("../assets/tavern_iso/tavern_iso.json", import.meta.url));
        if (!response.ok) throw new Error("Не удалось загрузить манифест таверны: HTTP " + response.status);
        manifest = await response.json();
        const results = await Promise.all(manifest.layers.map(layer => new Promise(resolve => {
          const image = new Image();
          image.onload = () => resolve({ ...layer, image });
          image.onerror = () => resolve({ ...layer, image: null, failed: true });
          image.src = new URL("../" + layer.file + "?v=20261211-02", import.meta.url).href;
        })));
        const failed = results.filter(layer => layer.failed);
        if (failed.length) {
          throw new Error("Не загрузились слои таверны: " + failed.map(layer => layer.name).join(", "));
        }
        const loadLightingImage = path => new Promise((resolve, reject) => {
          const image = new Image();
          image.onload = () => resolve(image);
          image.onerror = () => reject(new Error("Не удалось загрузить карту освещения: " + path));
          image.src = new URL("../assets/tavern_iso/lighting/" + path + "?v=20261211-03", import.meta.url).href;
        });
        const [darkness, glow] = await Promise.all([
          loadLightingImage("light_darkness.png"),
          loadLightingImage("light_glow_screen.png")
        ]);
        lightingLayers = { darkness, glow };
        loadedLayers = filterTavernLayers(results.sort((a, b) => a.order - b.order));
        onLoad?.(loadedLayers.length);
        return true;
      } catch (error) {
        manifest = null;
        loadedLayers = [];
        lightingLayers = null;
        loadPromise = null;
        onError?.(error);
        return false;
      }
    })();
    return loadPromise;
  }

  function drawBehindPlayer() {
    if (!manifest || !loadedLayers.length) return false;
    const player = getPlayerPosition();
    const objectLayers = loadedLayers.filter(layer => layer.group === "object");
    const { behind } = partitionTavernObjectLayers(objectLayers, player.x, player.y);
    for (const layer of loadedLayers) {
      if (layer.group !== "object" && layer.group !== "overhead") drawLayer(layer);
    }
    for (const layer of behind) drawLayer(layer);
    return true;
  }

  function drawInFrontOfPlayer() {
    if (!manifest || !loadedLayers.length) return;
    const player = getPlayerPosition();
    const objectLayers = loadedLayers.filter(layer => layer.group === "object");
    const { inFront } = partitionTavernObjectLayers(objectLayers, player.x, player.y);
    for (const layer of inFront) drawLayer(layer);
    for (const layer of loadedLayers) {
      if (layer.group === "overhead") drawLayer(layer);
    }
  }

  function drawLightingOverlays() {
    if (!manifest || !lightingLayers) return;
    const anchor = screenPoint(0, 0);
    const scale = 0.5;
    const left = anchor.x - manifest.origin[0] * scale;
    const top = anchor.y - manifest.origin[1] * scale;
    ctx.save();
    ctx.globalCompositeOperation = "source-over";
    ctx.drawImage(lightingLayers.darkness, left, top, manifest.width * scale, manifest.height * scale);
    ctx.globalCompositeOperation = "screen";
    ctx.drawImage(lightingLayers.glow, left, top, manifest.width * scale, manifest.height * scale);
    ctx.restore();
  }

  return {
    load,
    drawBehindPlayer,
    drawInFrontOfPlayer,
    drawLightingOverlays,
    get ready() { return loadedLayers.length > 0; },
    get layerCount() { return loadedLayers.length; }
  };
}
