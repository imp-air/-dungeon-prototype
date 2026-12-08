// Temporary camp merchant catalogue. Prices are provisional test values.
export const SHOP_ITEMS = Object.freeze([
  { id: "monster_essence", name: "Эссенция монстра", description: "Сгусток энергии из подземелья.", buyPrice: 18, sellPrice: 8, stock: 12 },
  { id: "dull_shard", name: "Тусклый осколок", description: "Невзрачный камень с тусклым блеском.", buyPrice: 12, sellPrice: 5, stock: 20 },
  { id: "green_shard", name: "Зелёный осколок", description: "Камень с прожилками неизвестного минерала.", buyPrice: 24, sellPrice: 10, stock: 10 },
  { id: "blue_shard", name: "Синий осколок", description: "Холодный на ощупь кристалл.", buyPrice: 32, sellPrice: 14, stock: 8 },
  { id: "red_shard", name: "Красный осколок", description: "Камень, будто хранящий тепло.", buyPrice: 36, sellPrice: 16, stock: 8 },
  { id: "pale_stone", name: "Бледный камень", description: "Обычный камень необычной формы.", buyPrice: 7, sellPrice: 2, stock: 30 },
  { id: "cracked_gem", name: "Треснувший самоцвет", description: "Повреждённый, но всё ещё ценный.", buyPrice: 45, sellPrice: 20, stock: 5 },
  { id: "dark_fragment", name: "Тёмный фрагмент", description: "Осколок неизвестного происхождения.", buyPrice: 55, sellPrice: 24, stock: 4 },
  { id: "amber_stone", name: "Янтарный камень", description: "Полупрозрачный камень медового оттенка.", buyPrice: 28, sellPrice: 12, stock: 9 },
  { id: "rough_crystal", name: "Необработанный кристалл", description: "Заготовка для будущих ремесленных систем.", buyPrice: 40, sellPrice: 18, stock: 6 },
]);
export function createShopStock() { return SHOP_ITEMS.map(item => ({ ...item })); }
