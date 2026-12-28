import type { QuestDef } from '../types';

export const QUESTS: Record<string, QuestDef> = {
  // === MAIN STORY QUEST CHAIN ===
  main_1_city: {
    id: 'main_1_city',
    title: 'Babak I: Panggilan Aethergard',
    category: 'main',
    giverNpcId: 'npc_arga',
    description:
      'Komandan Arga di Balai Serikat Petualang menantimu di sisi utara Alun-Alun Surya. Kenali pula Bram Besi di Bengkel Api Abadi sebelum keluar dari tembok kota.',
    recommendedLevel: 1,
    objectives: [
      {
        id: 'obj_talk_arga',
        description: 'Temui Komandan Arga di Balai Serikat Petualang',
        kind: 'talk',
        targetId: 'npc_arga',
        required: 1,
      },
      {
        id: 'obj_talk_bram',
        description: 'Kunjungi Pandai Besi Bram Besi di Bengkel Api Abadi',
        kind: 'talk',
        targetId: 'npc_bram',
        required: 1,
      },
    ],
    rewards: {
      exp: 90,
      gold: 85,
      reputation: 25,
      items: [
        { itemId: 'iron_ore', quantity: 3 },
        { itemId: 'wheat_bread', quantity: 2 },
      ],
    },
  },
  main_2_outskirts: {
    id: 'main_2_outskirts',
    title: 'Babak II: Ancaman di Pinggiran Kota',
    category: 'main',
    giverNpcId: 'npc_arga',
    prerequisiteQuestId: 'main_1_city',
    description:
      'Keluarlah melewati salah satu gerbang kota menuju Pinggiran Aethergard. Usir serigala liar dan pengintai bandit yang mengganggu para petani.',
    recommendedLevel: 2,
    objectives: [
      {
        id: 'obj_visit_outskirts',
        description: 'Jelajahi wilayah Pinggiran Kota',
        kind: 'visit',
        targetId: 'outskirts',
        required: 1,
      },
      {
        id: 'obj_kill_outskirts',
        description: 'Kalahkan musuh di Pinggiran Kota',
        kind: 'kill_any_zone',
        targetId: 'outskirts',
        required: 4,
      },
    ],
    rewards: {
      exp: 180,
      gold: 160,
      reputation: 45,
      items: [
        { itemId: 'iron_sword', quantity: 1 },
        { itemId: 'hp_potion_small', quantity: 2 },
      ],
    },
  },
  main_3_villages: {
    id: 'main_3_villages',
    title: 'Babak III: Persekutuan Empat Desa',
    category: 'main',
    giverNpcId: 'npc_arga',
    prerequisiteQuestId: 'main_2_outskirts',
    description:
      'Kunjungi desa-desa di luar pinggiran kota dan aktifkan Kuil Aether agar jalur Perjalanan Cepat dan pertahanan kerajaan kembali terhubung.',
    recommendedLevel: 5,
    objectives: [
      {
        id: 'obj_visit_villages',
        description: 'Capai wilayah Lingkar Empat Desa',
        kind: 'visit',
        targetId: 'villages',
        required: 1,
      },
      {
        id: 'obj_wayshrines',
        description: 'Aktifkan Kuil Aether di 2 Desa berbeda',
        kind: 'wayshrine',
        targetId: 'any_village',
        required: 2,
      },
    ],
    rewards: {
      exp: 360,
      gold: 300,
      reputation: 80,
      items: [
        { itemId: 'steel_ingot', quantity: 3 },
        { itemId: 'chain_hauberk', quantity: 1 },
      ],
    },
  },
  main_4_forging: {
    id: 'main_4_forging',
    title: 'Babak IV: Baja & Api Aether',
    category: 'main',
    giverNpcId: 'npc_arga',
    prerequisiteQuestId: 'main_3_villages',
    description:
      'Sebelum menembus Rimba Dalam dan Tanah Kelam, perkuat persenjataanmu di Pandai Besi dan uji kekuatanmu menghadapi monster di Rimba Dalam.',
    recommendedLevel: 10,
    objectives: [
      {
        id: 'obj_upgrade_gear',
        description: 'Perkuat senjata atau zirah di Pandai Besi',
        kind: 'upgrade',
        targetId: 'any',
        required: 2,
      },
      {
        id: 'obj_kill_deep',
        description: 'Kalahkan monster di Rimba Dalam',
        kind: 'kill_any_zone',
        targetId: 'deep_wilds',
        required: 5,
      },
    ],
    rewards: {
      exp: 680,
      gold: 540,
      reputation: 120,
      items: [
        { itemId: 'rune_fire', quantity: 1 },
        { itemId: 'protection_stone', quantity: 2 },
      ],
    },
  },
  main_5_malakor: {
    id: 'main_5_malakor',
    title: 'Babak V: Kejatuhan Malakor',
    category: 'main',
    giverNpcId: 'npc_arga',
    prerequisiteQuestId: 'main_4_forging',
    description:
      'Masuki Tanah Kelam jauh di utara Pusat Kota (510m+) dan tumbangkan Malakor, Penguasa Reruntuhan Aether untuk mengakhiri kutukan.',
    recommendedLevel: 20,
    objectives: [
      {
        id: 'obj_visit_blight',
        description: 'Masuki Tanah Kelam & Reruntuhan Kuno',
        kind: 'visit',
        targetId: 'blighted_lands',
        required: 1,
      },
      {
        id: 'obj_kill_malakor',
        description: 'Kalahkan Boss Utama: Malakor',
        kind: 'kill',
        targetId: 'boss_malakor',
        required: 1,
      },
    ],
    rewards: {
      exp: 2200,
      gold: 1600,
      reputation: 350,
      items: [
        { itemId: 'aether_cuirass', quantity: 1 },
        { itemId: 'aether_aegis', quantity: 1 },
      ],
    },
  },

  // === SIDE QUESTS & BOUNTIES ===
  side_iron_forge: {
    id: 'side_iron_forge',
    title: 'Pasokan Bijih untuk Bengkel',
    category: 'side',
    giverNpcId: 'npc_bram',
    description:
      'Bram Besi kehabisan bijih besi segar. Tambang urat besi di pinggiran kota atau Desa Bukit Besi dan kumpulkan 4 Bijih Besi.',
    recommendedLevel: 2,
    objectives: [
      {
        id: 'obj_iron_ore',
        description: 'Kumpulkan Bijih Besi',
        kind: 'collect',
        targetId: 'iron_ore',
        required: 4,
      },
    ],
    rewards: {
      exp: 140,
      gold: 135,
      reputation: 35,
      items: [
        { itemId: 'steel_ingot', quantity: 2 },
        { itemId: 'protection_stone', quantity: 1 },
      ],
    },
  },
  side_herb_gather: {
    id: 'side_herb_gather',
    title: 'Herbal Lembah untuk Tabib Nira',
    category: 'side',
    giverNpcId: 'npc_nira',
    description:
      'Tabib Nira membutuhkan Daun Herbal Merah segar yang tumbuh liar di pinggiran dan Desa Lembah Hijau untuk meracik ramuan bagi penjaga kota.',
    recommendedLevel: 2,
    objectives: [
      {
        id: 'obj_herb',
        description: 'Petik Daun Herbal Merah',
        kind: 'collect',
        targetId: 'healing_herb',
        required: 4,
      },
    ],
    rewards: {
      exp: 130,
      gold: 110,
      reputation: 30,
      items: [
        { itemId: 'hp_potion_small', quantity: 3 },
        { itemId: 'mana_potion_small', quantity: 2 },
      ],
    },
  },
  side_lembah_bandits: {
    id: 'side_lembah_bandits',
    title: 'Mengamankan Ladang Lembah Hijau',
    category: 'side',
    giverNpcId: 'npc_wira',
    description:
      'Pak Wira melaporkan perampok jalanan dan babi hutan liar merusak panen selatan. Bersihkan ancaman di sekitar Desa Lembah Hijau.',
    recommendedLevel: 5,
    objectives: [
      {
        id: 'obj_kill_highway',
        description: 'Kalahkan Perampok Jalanan',
        kind: 'kill',
        targetId: 'highway_bandit',
        required: 3,
      },
    ],
    rewards: {
      exp: 260,
      gold: 240,
      reputation: 60,
      items: [{ itemId: 'hunter_stew', quantity: 2 }],
    },
  },
  side_wolf_pack: {
    id: 'side_wolf_pack',
    title: 'Perburuan Serigala Rimba Kabut',
    category: 'side',
    giverNpcId: 'npc_rimba',
    description:
      'Pemburu Rimba meminta bantuan menekan populasi Serigala Abu yang kian mendekati pemukiman timur.',
    recommendedLevel: 6,
    objectives: [
      {
        id: 'obj_kill_gray_wolf',
        description: 'Kalahkan Serigala Abu Rimba',
        kind: 'kill',
        targetId: 'gray_wolf',
        required: 4,
      },
    ],
    rewards: {
      exp: 310,
      gold: 265,
      reputation: 65,
      items: [
        { itemId: 'roasted_meat', quantity: 3 },
        { itemId: 'rune_frost', quantity: 1 },
      ],
    },
  },
  side_mining_golem: {
    id: 'side_mining_golem',
    title: 'Gema Golem di Ngarai Barat',
    category: 'side',
    giverNpcId: 'npc_guntur',
    description:
      'Para penambang Bukit Besi ketakutan karena Golem Batu bangkit dekat urat Mithril barat. Hancurkan 2 Golem Batu.',
    recommendedLevel: 13,
    objectives: [
      {
        id: 'obj_kill_golem',
        description: 'Kalahkan Golem Batu Ngarai',
        kind: 'kill',
        targetId: 'stone_golem',
        required: 2,
      },
    ],
    rewards: {
      exp: 620,
      gold: 490,
      reputation: 110,
      items: [{ itemId: 'mithril_ore', quantity: 4 }],
    },
  },
  side_cursed_patrol: {
    id: 'side_cursed_patrol',
    title: 'Patroli Ksatria Terkutuk',
    category: 'side',
    giverNpcId: 'npc_selina',
    description:
      'Kapten Selina meminta bantuan memukul mundur Ksatria Terkutuk yang berkeliaran di utara Desa Pos Utara.',
    recommendedLevel: 15,
    objectives: [
      {
        id: 'obj_kill_cursed',
        description: 'Kalahkan Ksatria Terkutuk',
        kind: 'kill',
        targetId: 'cursed_knight',
        required: 3,
      },
    ],
    rewards: {
      exp: 790,
      gold: 640,
      reputation: 130,
      items: [
        { itemId: 'aether_crystal', quantity: 2 },
        { itemId: 'hp_potion_large', quantity: 3 },
      ],
    },
  },
  bounty_fenrir: {
    id: 'bounty_fenrir',
    title: 'Bounty: Raja Serigala Fenrir Rimba',
    category: 'bounty',
    giverNpcId: 'npc_arga',
    description:
      'Buruan bayaran tinggi! Fenrir Rimba (Lv. 14) meneror ujung hutan timur (470m dari kota). Bawa kepalanya dan klaim hadiah besar.',
    recommendedLevel: 14,
    objectives: [
      {
        id: 'obj_boss_fenrir',
        description: 'Tumbangkan World Boss: Fenrir Rimba',
        kind: 'kill',
        targetId: 'boss_fenrir',
        required: 1,
      },
    ],
    rewards: {
      exp: 900,
      gold: 750,
      reputation: 160,
      items: [
        { itemId: 'mithril_blade', quantity: 1 },
        { itemId: 'protection_stone', quantity: 2 },
      ],
    },
  },
  bounty_obsidian: {
    id: 'bounty_obsidian',
    title: 'Bounty: Golem Obsidian Purba',
    category: 'bounty',
    giverNpcId: 'npc_arga',
    description:
      'Buruan elit! Raksasa Obsidian (Lv. 19) mengguncang kawah barat terluar (475m dari kota). Hancurkan ancaman ini.',
    recommendedLevel: 19,
    objectives: [
      {
        id: 'obj_boss_obsidian',
        description: 'Tumbangkan World Boss: Golem Obsidian Purba',
        kind: 'kill',
        targetId: 'boss_obsidian_golem',
        required: 1,
      },
    ],
    rewards: {
      exp: 1450,
      gold: 1100,
      reputation: 220,
      items: [
        { itemId: 'aether_crown', quantity: 1 },
        { itemId: 'aether_crystal', quantity: 3 },
      ],
    },
  },
};

export const QUEST_LIST: QuestDef[] = Object.values(QUESTS);
