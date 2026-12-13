// Isometric dungeon sprite renderer.
// The world grid remains the source of truth for both floor and wall collision.
export const DUNGEON_PROP_SPRITES = Object.freeze({
  crate: "prop_crate",
  barrel: "prop_barrel",
  pillar: "prop_pillar"
});

const FLOOR_VARIANTS = Object.freeze([
  "floor_stone_a", "floor_stone_b", "floor_stone_big",
  "floor_cracked", "floor_mossy", "floor_dark"
]);

const BACK_WALL_VARIANTS = Object.freeze([
  "wall_plain", "wall_mossy", "wall_cracked"
]);

const FRONT_WALL_VARIANTS = Object.freeze([
  "wall_low_plain", "wall_low_mossy"
]);

function stableHash(x, y, salt = 0) {
  let value = Math.imul(x + 17 + salt, 374761393) ^ Math.imul(y + 31 - salt, 668265263);
  value = Math.imul(value ^ (value >>> 13), 1274126177);
  return (value ^ (value >>> 16)) >>> 0;
}

function isWalkable(world, x, y) {
  return world[y]?.[x] === 1;
}

export function getDungeonFloorSpriteName(x, y) {
  return FLOOR_VARIANTS[stableHash(x, y) % FLOOR_VARIANTS.length];
}

// Each exposed tile contributes at most one wall segment per visual layer.
// -x/-y are the far sides of the isometric diamond; +x/+y are the near sides.
export function getDungeonWallCells(world, layer = "back") {
  if (!Array.isArray(world) || !["back", "front", "front-all"].includes(layer)) return [];
  const walls = [];
  for (let y = 0; y < world.length; y++) {
    for (let x = 0; x < (world[y]?.length || 0); x++) {
      if (!isWalkable(world, x, y)) continue;
      const exposed = layer === "back"
        ? { x: !isWalkable(world, x - 1, y), y: !isWalkable(world, x, y - 1) }
        : layer === "front"
          ? { x: !isWalkable(world, x + 1, y), y: !isWalkable(world, x, y + 1) }
          : { x: !isWalkable(world, x - 1, y) || !isWalkable(world, x + 1, y), y: !isWalkable(world, x, y - 1) || !isWalkable(world, x, y + 1) };
      if (!exposed.x && !exposed.y) continue;
      const visualLayer = layer === "front-all" ? "front" : layer;
      const hash = stableHash(x, y, visualLayer === "back" ? 7 : 19);
      let sprite;
      if (visualLayer === "back") {
        if (hash % 9 === 0) sprite = exposed.y ? "wall_torch_y" : "wall_torch_x";
        else sprite = BACK_WALL_VARIANTS[hash % BACK_WALL_VARIANTS.length];
      } else {
        sprite = FRONT_WALL_VARIANTS[hash % FRONT_WALL_VARIANTS.length];
      }
      walls.push({ x, y, sprite, layer: visualLayer, sides: [ ...(exposed.x ? ["x"] : []), ...(exposed.y ? ["y"] : []) ] });
    }
  }
  return walls.sort((a, b) => (a.x + a.y) - (b.x + b.y) || a.y - b.y || a.x - b.x);
}

export function getDungeonWallOcclusionAlpha(wall, entities = []) {
  if (!wall || wall.layer !== "front" || !Array.isArray(entities)) return 1;
  const centerX = wall.x + 0.5, centerY = wall.y + 0.5;
  const sides = Array.isArray(wall.sides) && wall.sides.length ? wall.sides : ["x", "y"];
  const isOccluded = entities.some(entity => {
    if (!entity || entity.alive === false ||
        !Number.isFinite(entity.x) || !Number.isFinite(entity.y)) return false;
    // Fade a three-segment run along the same exposed wall edge, not just
    // the single tile directly covering the actor.
    return sides.some(side => side === "x"
      ? Math.abs(entity.x - centerX) <= 0.72 && Math.abs(entity.y - centerY) <= 1.62
      : Math.abs(entity.y - centerY) <= 0.72 && Math.abs(entity.x - centerX) <= 1.62);
  });
  return isOccluded ? 0.28 : 1;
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

  function drawSprite(name, x, y, alpha = 1) {
    const sprite = sprites.get(name);
    if (!sprite?.image?.complete || !sprite.image.naturalWidth) return false;
    const point = screenPoint(x, y);
    const rect = getDungeonSpriteRect(sprite, point);
    const previousAlpha = ctx.globalAlpha;
    ctx.globalAlpha = previousAlpha * alpha;
    ctx.drawImage(sprite.image, rect.x, rect.y, rect.width, rect.height);
    ctx.globalAlpha = previousAlpha;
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
          image.src = new URL("../" + sprite.file + "?v=20261211-07", import.meta.url).href;
        })));
        const failed = loaded.filter(sprite => !sprite.image);
        sprites = new Map(loaded.filter(sprite => sprite.image).map(sprite => [sprite.name, sprite]));
        const requiredFloors = ["floor_stone_a", "floor_stone_b", "floor_stone_big", "floor_cracked", "floor_mossy", "floor_dark"];
        const missingFloors = requiredFloors.filter(name => !sprites.has(name));
        if (missingFloors.length === requiredFloors.length) {
          throw new Error("Не загрузились основные напольные спрайты: " + missingFloors.join(", "));
        }
        if (failed.length) console.warn("Часть спрайтов подземелья не загрузилась:", failed.map(sprite => sprite.name));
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

  function drawWalls(world, layer = "back", entities = []) {
    if (!manifest) return false;
    const walls = getDungeonWallCells(world, layer);
    for (const wall of walls) {
      const alpha = layer === "front" ? getDungeonWallOcclusionAlpha(wall, entities) : 1;
      drawSprite(wall.sprite, wall.x + 0.5, wall.y + 0.5, alpha);
    }
    return true;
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
    drawWalls,
    drawProps,
    drawFloorExit,
    get ready() { return sprites.size > 0; },
    get spriteCount() { return sprites.size; }
  };
}
