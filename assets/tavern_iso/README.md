# Изометрическая таверна «У последнего костра» (2:1)

Сцена 2000 x 1266 px, комната 18 x 12 тайлов, стены высотой 3. Ромб тайла: 128 x 64 px (halfW=64, halfH=32).
Стиль тот же, что в «Последнем костре»: мягкие градиенты, запечённые тени, тёплый свет. Без Kenney.

## Проекция
    sx = origin.x + (x - y) * halfW
    sy = origin.y + (x + y) * halfH - z * zUnit
x идёт вправо-вниз, y влево-вниз, z вверх (в «высотах тайла», zUnit = 72 px). origin, halfW, halfH, zUnit лежат в `tavern_iso.json`.
Рендер сделан с half-width 64. Если в игре `TILE = 32` (half-width 32), рисуй спрайты с масштабом **0.5**.

## Файлы
- `tavern_iso_scene_lit.png` — сцена со светом; `tavern_iso_scene_unlit.png` — без света
- `tavern_iso_parts_sheet.png` — превью деталей
- `tavern_iso.json` — манифест: позиция каждого PNG (x, y в пикселях сцены), порядок отрисовки, footprint в тайлах, коллизии, интерактивные точки, источники света
- `assets/tavern_iso/{background, floor, floor_decals, walls, wall_decor, objects, overhead, lighting}` — 57 PNG

## Как собрать
Клади PNG по `x, y` из манифеста в порядке `order` (группы: bg, floor, decal, wall, walldeco, object, overhead).
Внутри `object` порядок уже посчитан по глубине. Пересборка даёт `tavern_iso_scene_unlit.png` ровно.
Для игрока на карте: рисуй его между объектами по тому же правилу глубины (footprint в тайлах: если игрок целиком «позади» по x или по y — раньше предмета).
Свет: `light_darkness.png` обычным наложением, затем `light_glow_screen.png` в режиме screen. Источники с координатами (x, y, z в тайлах) — в `lights`.

## Ключевые места
- Выход: проём в левой стене, y 10.0..11.7 (`walkable.exitDoor`), над ним табличка «ВЫХОД»
- Стенд объявлений: `notice_board`, точка взаимодействия в `interactables`
- Стойка регистрации: `registration_desk`, точка в `interactables`
- Лестница в комнаты: `stairs_up`
- Бар, камин, столы, лавки, бочки, собака на ковре, люстра — отдельными PNG

Коллизии даны в тайлах прямоугольником `[x0, y0, x1, y1]`. Это основа, подправь под свою физику.
