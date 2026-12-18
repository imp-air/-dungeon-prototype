const MANIFEST_URL = new URL("../assets/camp_iso.json", import.meta.url);

export function createCampAssetRenderer() {
  let manifest = null;
  let images = new Map();
  let spritesByName = new Map();
  let loading = null;
  let ready = false;
  let loadError = null;

  async function load() {
    if (loading) return loading;
    loading = (async () => {
      const response = await fetch(MANIFEST_URL);
      if (!response.ok) throw new Error(`Camp manifest request failed: ${response.status}`);
      const data = await response.json();
      const entries = Object.values(data.sprites || {});
      const loaded = await Promise.all(entries.map(meta => new Promise(resolve => {
        const image = new Image();
        image.onload = () => resolve([meta.name, image]);
        image.onerror = () => resolve([meta.name, null]);
        image.src = new URL(`../${meta.file}`, import.meta.url).href;
      })));
      manifest = data;
      spritesByName = new Map(entries.map(meta => [meta.name, meta]));
      images = new Map(loaded);
      const missing = loaded.filter(([, image]) => !image).map(([name]) => name);
      if (missing.length) throw new Error(`Camp sprites failed to load: ${missing.join(", ")}`);
      ready = true;
      return true;
    })().catch(error => {
      loadError = error;
      loading = null;
      throw error;
    });
    return loading;
  }

  function layoutFor(partySize = 1) {
    if (!manifest) return [];
    const count = Math.max(1, Math.min(8, Math.floor(Number(partySize) || 1)));
    return manifest.layouts?.[String(count)] || manifest.layouts?.["1"] || [];
  }

  function draw(ctx, { screenPoint, tileSize = 32, partySize = 1, beforeObjects = null } = {}) {
    if (!ready || !manifest || typeof screenPoint !== "function") return false;
    const scale = tileSize / (manifest.halfW || 64);
    const [columns, rows] = manifest.map?.tiles || [20, 14];
    const pathTiles = new Set((manifest.map?.pathTiles || []).map(([x, y]) => `${x},${y}`));
    const groundNames = ["ground_grass_a", "ground_grass_b", "ground_grass_dark", "ground_grass_flowers", "ground_grass_leaves"];
    const drawSprite = (name, x, y) => {
      const meta = spritesByName.get(name);
      const image = images.get(name);
      if (!meta || !image) return;
      const point = screenPoint(x, y);
      const anchor = meta.anchor || [0, 0];
      ctx.drawImage(image, point.x - anchor[0] * scale, point.y - anchor[1] * scale,
        meta.w * scale, meta.h * scale);
    };

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    // Ground pass: the dirt path remains aligned with the entrance and exit triggers.
    for (let sum = 0; sum < columns + rows - 1; sum++) {
      for (let x = Math.max(0, sum - rows + 1); x <= Math.min(columns - 1, sum); x++) {
        const y = sum - x;
        let name;
        if (pathTiles.has(`${x},${y}`)) name = "ground_dirt_path";
        else if (Math.hypot(x - 8.5, y - 8.5) < 2.2) name = "ground_cobble";
        else {
          const hash = Math.abs(Math.sin(x * 127.1 + y * 311.7) * 43758.5453) % 1;
          name = groundNames[Math.floor(hash * groundNames.length)];
        }
        drawSprite(name, x, y);
      }
    }

    if (typeof beforeObjects === "function") beforeObjects();

    // Object pass: painter order follows the manifest's multi-cell footprint.
    const placements = layoutFor(partySize).slice().sort((a, b) => {
      const sa = spritesByName.get(a.sprite);
      const sb = spritesByName.get(b.sprite);
      const as = sa?.size || [1, 1], bs = sb?.size || [1, 1];
      return (a.x + as[0] + a.y + as[1]) - (b.x + bs[0] + b.y + bs[1]);
    });
    for (const placement of placements) drawSprite(placement.sprite, placement.x, placement.y);

    const partyCount = Math.max(1, Math.min(8, Math.floor(Number(partySize) || 1)));
    const lightSet = manifest.lights?.[String(partyCount)];
    const lights = Array.isArray(lightSet)
      ? lightSet
      : (partyCount <= 4 ? manifest.lights?.["4"] : manifest.lights?.["8"]) || manifest.lights?.["1"] || [];
    if (lights.length) {
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      for (const light of lights) {
        const point = screenPoint(light.x, light.y);
        const radius = Math.max(tileSize, (light.radiusTiles || 3) * tileSize);
        const rgb = light.color === "cool" ? "135,178,255" : "255,181,96";
        const strength = Math.max(0, Math.min(1, Number(light.intensity) || 0.5));
        const glow = ctx.createRadialGradient(point.x, point.y, 0, point.x, point.y, radius);
        glow.addColorStop(0, `rgba(${rgb},${0.18 * strength})`);
        glow.addColorStop(0.42, `rgba(${rgb},${0.07 * strength})`);
        glow.addColorStop(1, `rgba(${rgb},0)`);
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(point.x, point.y, radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
    return true;
  }

  function getObstacles(partySize = 1) {
    if (!ready || !manifest) return [];
    return layoutFor(partySize).flatMap(placement => {
      const meta = spritesByName.get(placement.sprite);
      if (!meta?.blocks || placement.sprite === "prop_exit_gate_x" || placement.sprite === "prop_merchant_stall") return [];
      const size = meta.size || [1, 1];
      const radius = Math.max(0.28, Math.min(0.78, 0.24 + 0.18 * Math.max(size[0], size[1])));
      return [{ x: placement.x + size[0] / 2, y: placement.y + size[1] / 2, r: radius, type: placement.sprite }];
    });
  }

  return {
    load,
    draw,
    getObstacles,
    get ready() { return ready; },
    get error() { return loadError; },
    get manifest() { return manifest; }
  };
}
