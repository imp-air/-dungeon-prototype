// Isometric dungeon sprite renderer.
// Uses the supplied Kenney-style pack while leaving procedural generation,
// movement, collision and enemy simulation untouched.

export const DUNGEON_PROP_SPRITES = Object.freeze({
  crate: "prop_crate",
  barrel: "prop_barrel",
  pillar: "prop_pillar"
});

const FLOOR_VARIANTS = Object.freeze([
  "floor_stone_a",
  "floor_stone_b",
  "floor_stone_big",
  "floor_cracked",
  "floor_mossy",
  "floor_dark"
]);

export function getDungeonFloorSpriteName(x, y) {
  // Stable per-cell variation: floors do not flicker or reshuffle between frames.
  const value = Math.abs(Math.imul(x + 17, 374761393) ^ Math.imul(y + 31, 668265263));
  return FLOOR_VARIANTS[value % FLOOR_VARIANTS.length];
}

export function getDungeonSpriteRect(sprite, point, scale = 0.5) {
  return {
    x: point.x - sprite.anchor[0] * scale,
    y: point.y - sprite.anchor[1] * scale,
    width: sprite.w * scale,
    height: sprite.h * scale
  };
}

export function createDungeonAssetRenderer({ ctx, screenPoint, onLoad, onError }) {
  let manifest = null;
  let sprites = new Map();
  let loadPromise = null;

  function drawSprite(name, x, y) {
    const sprite = sprites.get(name);
    if (!sprite?.image?.complete || !sprite.image.naturalWidth) return false;
    const point = screenPoint(x, y);
    const rect = getDungeonSpriteRect(sprite, point);
    ctx.drawImage(sprite.image, rect.x, rect.y, rect.width, rect.height);
    return true;
  }

  async function load() {
    if (loadPromise) return loadPromise;
    loadPromise = (async () => {
      try {
        const response = await fetch(new URL("../assets/dungeon_iso/dungeon_iso.json", import.meta.url));
        if (!response.ok) throw new Error("Не удалось загрузить манифест подземелья: HTTP " + response.status);
        manifest = await response.json();
        const loaded = await Promise.all(manifest.sprites.map(sprite => new Promise(resolve => {
          const image = new Image();
          image.onload = () => resolve({ ...sprite, image });
          image.onerror = () => resolve({ ...sprite, image: null });
          image.src = new URL("../" + sprite.file + "?v=20261211-06", import.meta.url).href;
        })));
        const failed = loaded.filter(sprite => !sprite.image);
        sprites = new Map(loaded.filter(sprite => sprite.image).map(sprite => [sprite.name, sprite]));
        const requiredFloors = ["floor_stone_a", "floor_stone_b", "floor_stone_big", "floor_cracked", "floor_mossy", "floor_dark"];
        const missingFloors = requiredFloors.filter(name => !sprites.has(name));
        if (missingFloors.length === requiredFloors.length) {
          throw new Error("Не загрузились основные напольные спрайты: " + missingFloors.join(", "));
        }
        if (failed.length) console.warn("Часть необязательных спрайтов подземелья не загрузилась:", failed.map(sprite => sprite.name));
        onLoad?.(sprites.size);
        return true;
      } catch (error) {
        manifest = null;
        sprites = new Map();
        onError?.(error);
        return false;
      }
    })();
    return loadPromise;
  }

  function drawFloorTile(x, y) {
    if (!manifest) return false;
    return drawSprite(getDungeonFloorSpriteName(x, y), x, y);
  }

  function drawProps(props) {
    if (!manifest) return false;
    const ordered = [...props].sort((a, b) => (a.x + a.y) - (b.x + b.y));
    for (const prop of ordered) {
      const spriteName = DUNGEON_PROP_SPRITES[prop.type];
      if (spriteName) drawSprite(spriteName, prop.x, prop.y);
    }
    return true;
  }

  function drawFloorExit(x, y) {
    if (!manifest) return false;
    return drawSprite("floor_stairs_down", x, y);
  }

  return {
    load,
    drawFloorTile,
    drawProps,
    drawFloorExit,
    get ready() { return sprites.size > 0; },
    get spriteCount() { return sprites.size; }
  };
}
