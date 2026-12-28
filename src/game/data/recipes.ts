import type { RecipeDef } from '../types';

export const RECIPES: RecipeDef[] = [
  // === MEMASAK (API UNGGUN / PENGINAPAN) ===
  {
    id: 'cook_bread',
    name: 'Roti Gandum Hangat',
    station: 'cooking',
    resultItemId: 'wheat_bread',
    resultQty: 2,
    ingredients: [{ itemId: 'wheat', quantity: 2 }],
    description: 'Panggang Gandum Emas menjadi dua potong roti hangat pengisi lapar.',
  },
  {
    id: 'cook_roasted_meat',
    name: 'Daging Panggang Rempah',
    station: 'cooking',
    resultItemId: 'roasted_meat',
    resultQty: 1,
    ingredients: [
      { itemId: 'raw_meat', quantity: 1 },
      { itemId: 'oak_wood', quantity: 1 },
    ],
    description: 'Memanggang daging buruan segar untuk mengisi 52 Lapar dan memberi efek Kenyang.',
  },
  {
    id: 'cook_hunter_stew',
    name: 'Sup Pemburu Hangat',
    station: 'cooking',
    resultItemId: 'hunter_stew',
    resultQty: 1,
    ingredients: [
      { itemId: 'raw_meat', quantity: 2 },
      { itemId: 'forest_mushroom', quantity: 2 },
      { itemId: 'healing_herb', quantity: 1 },
    ],
    description: 'Hidangan hangat lengkap yang memulihkan Lapar, Nyawa, Energi, dan Mana sekaligus.',
  },
  {
    id: 'cook_royal_feast',
    name: 'Hidangan Bangsawan Aethergard',
    station: 'cooking',
    resultItemId: 'royal_feast',
    resultQty: 1,
    ingredients: [
      { itemId: 'raw_meat', quantity: 3 },
      { itemId: 'wheat', quantity: 2 },
      { itemId: 'forest_mushroom', quantity: 2 },
      { itemId: 'mana_flower', quantity: 1 },
    ],
    description: 'Sajian kelas atas untuk persiapan menantang Boss di Tanah Kelam.',
  },

  // === ALKIMIA & PELEBURAN (APOTEK / BENGKEL) ===
  {
    id: 'alch_hp_small',
    name: 'Ramuan Nyawa Kecil',
    station: 'alchemy',
    resultItemId: 'hp_potion_small',
    resultQty: 2,
    ingredients: [{ itemId: 'healing_herb', quantity: 2 }],
    description: 'Menyuling Daun Herbal Merah menjadi dua botol Ramuan Nyawa.',
  },
  {
    id: 'alch_hp_large',
    name: 'Ramuan Nyawa Agung',
    station: 'alchemy',
    resultItemId: 'hp_potion_large',
    resultQty: 1,
    ingredients: [
      { itemId: 'healing_herb', quantity: 3 },
      { itemId: 'forest_mushroom', quantity: 1 },
      { itemId: 'aether_crystal', quantity: 1 },
    ],
    description: 'Ramuan pemulihan tingkat tinggi untuk pertempuran berat.',
  },
  {
    id: 'alch_mana_small',
    name: 'Ramuan Mana Biru',
    station: 'alchemy',
    resultItemId: 'mana_potion_small',
    resultQty: 2,
    ingredients: [{ itemId: 'mana_flower', quantity: 2 }],
    description: 'Sari Bunga Embun Aether pengisi Mana cepat.',
  },
  {
    id: 'alch_mana_large',
    name: 'Ramuan Mana Murni',
    station: 'alchemy',
    resultItemId: 'mana_potion_large',
    resultQty: 1,
    ingredients: [
      { itemId: 'mana_flower', quantity: 3 },
      { itemId: 'aether_crystal', quantity: 1 },
    ],
    description: 'Konsentrat kristal Aether untuk memulihkan 140 Mana seketika.',
  },
  {
    id: 'alch_antidote',
    name: 'Penawar Racun & Luka',
    station: 'alchemy',
    resultItemId: 'antidote',
    resultQty: 2,
    ingredients: [
      { itemId: 'healing_herb', quantity: 1 },
      { itemId: 'forest_mushroom', quantity: 1 },
    ],
    description: 'Membersihkan Racun, Terbakar, dan Pendarahan.',
  },
  {
    id: 'alch_steel_ingot',
    name: 'Lebur Batang Baja Tempa',
    station: 'alchemy',
    resultItemId: 'steel_ingot',
    resultQty: 1,
    ingredients: [
      { itemId: 'iron_ore', quantity: 3 },
      { itemId: 'oak_wood', quantity: 1 },
    ],
    description: 'Memurnikan 3 Bijih Besi menjadi 1 Batang Baja Tempa untuk upgrade senjata/zirah.',
  },
];
