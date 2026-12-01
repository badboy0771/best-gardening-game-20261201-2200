# Kebun Senja — Game Berkebun

[![make.fun](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/c/best-gardening-game-20261201-2200)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/badboy0771/best-gardening-game-20261201-2200/rank.svg)](https://make.fun/c/best-gardening-game-20261201-2200)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/badboy0771/best-gardening-game-20261201-2200/reward.svg)](https://make.fun/c/best-gardening-game-20261201-2200)

**Kebun Senja** adalah game berkebun 2D untuk kompetisi make.fun
[best-gardening-game-20261201-2200](https://make.fun/c/best-gardening-game-20261201-2200)
($100). Rawat 24 bedeng melewati empat musim: tanam, siram, panen, dan jual —
sambil menjaga tanah tetap lembap dan menjual di musim yang tepat.

## Cara bermain

- **1 Tanam** — tanam benih pilihan di petak kosong.
- **2 Siram** — siram petak dari gayung (isi 10x per hari, isi ulang di sumur dengan **R**).
- **3 Panen** — panen tanaman yang sudah siap (berkilau, label "SIAP PANEN").
- **4 Benih** — ganti benih pilihan. **B** beli 1 benih, **J** jual semua panen.
- **Spasi** pakai alat di petak kursor (panah/WASD menggerakkan kursor),
  **Enter** akhiri hari, **P** jeda, **M** bisu.
- Klik mouse juga bisa: klik petak untuk memakai alat, klik kartu benih di toko
  untuk membeli, klik sumur untuk mengisi gayung.

## Tanaman

| Tanaman | Panen | Benih | Jual | Musim favorit |
| --- | --- | --- | --- | --- |
| Cabai | 1 hari | 5 koin | 12 koin | Panas (×1,5) |
| Tomat | 2 hari | 10 koin | 26 koin | Semi (×1,5) |
| Labu | 4 hari | 25 koin | 85 koin | Gugur (×1,5) |
| Bunga Matahari | 3 hari | 15 koin | 40 koin | Panas (×2) |

Setiap tanaman tumbuh dalam 4 tahap yang terlihat berbeda (kecambah → muda →
berbunga → siap panen). Tanaman hanya tumbuh kalau tanahnya lembap — tanaman
kering tidak tumbuh. Musim Dingin memperlambat pertumbuhan menjadi setengah,
dan musim Panas mengeringkan tanah paling cepat. Keputusan yang berarti:
tanam sekarang, atau tunggu musim favorit untuk bonus harga? Panen sekarang,
atau simpan dan jual saat musim favorit tiba?

## Musim

Empat musim × 7 hari (Semi → Panas → Gugur → Dingin), kalender 28 hari tampil
di HUD bersama koin, isi gayung, inventaris benih, dan inventaris panen. Setiap
hari berakhir dengan ringkasan: berapa tanaman tumbuh, berapa yang kehausan,
dan berapa yang siap panen.

## Menjalankan

Game ini file statis tanpa build step dan tanpa request network — semua gambar
dan suara digambar/disintesis di canvas/WebAudio.

```sh
node serve.ts   # lalu buka http://localhost:8080
```

Screenshot (`screenshots/`, 1280×720) diambil dari render asli game di
Chromium headless lewat mode `?shot=cover|water|harvest|season`.

## Struktur kode

- `game/index.html` — halaman game.
- `game/src/config.js` — semua angka: tanaman, musim, harga, layout.
- `game/src/crops.js` — aturan tumbuh, bonus musim, harga jual.
- `game/src/world.js` — state kebun, kelembapan tanah, ekonomi, akhir hari.
- `game/src/input.js` — keyboard + mouse.
- `game/src/render.js` — semua gambar: tanaman, sumur, gayung, HUD, toko.
- `game/src/shots.js` — empat scene screenshot lewat aturan main yang asli.
- `game/src/main.js` — loop utama, layar (judul/main/jeda/ringkasan), suara.
- `main.ts` — menyerahkan game + screenshot ke `/output` beserta `dossier.json`.

Lisensi: MIT.
