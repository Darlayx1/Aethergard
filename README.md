# Aethergard — First-Person 3D Action RPG Realistis

**Aethergard** adalah game **First-Person 3D Action RPG** berbasis web (`Three.js` + `TypeScript` + `React` + `Vite`) sepenuhnya dalam **Bahasa Indonesia**, dirancang dengan estetika UI/UX modern-premium (*Obsidian & Kuningan Tempa*) yang responsif untuk **Desktop, Tablet, Mobile Landscape, dan Mobile Portrait**.

## Fitur Utama

- **Dunia Terbuka 5 Zona Konsentris (`1.200m × 1.200m`)**:
  - **Pusat Kota Aethergard (`0–95m`)**: Benteng batu, 4 gerbang utama, Alun-Alun Surya, Air Mancur Aether, Citadel/Balai Serikat, Bengkel Pandai Besi, Pasar, Gudang Senjata & Zirah, Apotek Alkimia, Penginapan, Kandang Kuda, dan warga patroli.
  - **Pinggiran Kota (`95–185m`)**: Ladang gandum, kincir angin berputar, sungai & jembatan kayu, rumah pengrajin, ancaman awal Lv. 1–3.
  - **Lingkar Empat Desa (`185–310m`)**: *Desa Lembah Hijau* (Selatan), *Desa Rimba Kabut* (Timur), *Desa Bukit Besi* (Barat), dan *Desa Pos Utara* (Utara) lengkap dengan NPC lokal, pedagang, dan Kuil Aether (*Fast Travel*).
  - **Rimba Dalam & Ngarai Liar (`310–440m`)**: Hutan pinus purba, kamp bandit, peti harta karun, bijih Mithril, dan musuh Lv. 9–16.
  - **Tanah Kelam & Reruntuhan Kuno (`440–580m`)**: Kabut kelam, abu melayang, musuh elit Lv. 17–25+, serta **3 World Boss** (*Fenrir Rimba*, *Golem Obsidian Purba*, dan Boss Utama *Malakor*).
- **Pertarungan First-Person Taktis**: Combo 3-tahap, Serangan Berat (*Charge*), Perisai & *Perfect Parry* (memicu *Stagger* & *Riposte*), Mode Mengendap (*Stealth 2× Damage*), Obor tangan kiri dinamis, Kuda Perang, serta **6 Skill Khusus Aether** (*Tebasan Aether*, *Badai Baja*, *Hantaman Perisai*, *Cahaya Pemulih*, *Langkah Bayangan*, *Ledakan Nova Aether*).
- **Perkuat Senjata, Zirah & Batu Rune**: Penempaan `+0` hingga `+10` di Pandai Besi (dengan opsi *Batu Pelindung Tempa*), 5 slot perlengkapan (*Senjata, Perisai, Helm, Zirah Dada, Sepatu*), serta 4 jenis *Batu Rune Aether* (*Api, Es, Guntur, Darah*).
- **Status Survival & Progresi RPG**: **Nyawa (HP)**, **Lapar**, **Energi (Stamina)**, dan **Mana**, efek status aktif (*Kenyang, Lapar, Kelaparan, Hangat, Racun, Terbakar, Berdarah*), Gathering/Mining/Cooking/Alchemy, 13 Quest & Bounty, Reputasi & Gelar, Bestiary, Siklus Siang-Malam & Cuaca Dinamis, Audio Prosedural Web Audio API, dan Save/Load (3 slot + Auto-Save + JSON Export/Import).
- **Kontrol Dual-Mode Desktop & Mobile**: Otomatis mendeteksi perangkat sentuh dengan **Virtual Analog Joystick**, geser kamera multi-touch 360°, kluster tombol aksi/parry/skill ergonomis, dan *adaptive bottom-sheet modals*.

## Menjalankan Proyek

```bash
npm install
npm run dev
```

## Pengujian & Build Produksi

```bash
npm test      # Menjalankan suite uji otomatis Vitest
npm run lint  # Memeriksa kualitas kode dengan oxlint
npm run build # Kompilasi TypeScript + bundle produksi Vite
```
