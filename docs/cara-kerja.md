# Cara kerja

## Cara skornya dihitung

1. Tiap OS mulai dari 30 poin. OS yang nggak lolos syarat minimum dicoret.
2. Slider kebiasaan bernilai 0 sampai 3. Nilai pemakaian adalah rata-rata berbobot, jadi yang "Tiap hari" dihitung tiga kali yang "Jarang". Sumbangannya sampai 45 poin.
3. RAM menyumbang sampai 15 poin, lalu disk, prosesor, kartu grafis, pengalaman, dan selera desktop.
4. Tiap aplikasi dan game dicarikan jalan keluarnya. Potongannya dikali tingkat pentingnya. Cuma yang "Wajib" yang bisa mencoret OS.
5. Tiap distro dinilai per desktop, lalu diambil yang terbaik.

Semua faktor tampil di "lihat hitungannya". Nilai pemakaian, batas RAM yang lega, bobot slider, dan perkiraan kekuatan perangkat adalah penilaian pembuat, bukan angka resmi.

## Cara menilai game lancar atau tidak

`logika/tenaga.js` mengubah nama prosesor dan kartu grafis jadi angka perkiraan (GTX 1060 6 GB = 100, i5-8400 = 100), lalu `logika/game.js` membandingkannya dengan syarat resmi game:

- **Di bawah syarat minimum:** RAM, kartu grafis, atau prosesornya jelas kurang, atau gamenya wajib SSD tapi disknya HDD.
- **Di bawah minimum, mungkin masih jalan di 720p:** yang kurang cuma kartu grafis, dan kekuatannya masih separuh lebih dari yang diminta. Gambar 720p pikselnya kurang dari separuh 1080p.
- **Jalan, setelan rendah sampai sedang:** lolos minimum, belum sampai yang disarankan.
- **Harusnya lancar:** memenuhi yang disarankan. Ini bukan jaminan FPS.

- **Tergantung tipe grafisnya:** yang dipilih baru serinya, dan cuma sebagian tipe di seri itu yang cukup kuat.

Grafis bawaan dicocokkan dengan skor 3DMark Fire Strike Graphics dari technical.city dan Notebookcheck. Nama yang sama bisa berarti chip yang beda jauh (Vega 8 di Ryzen 3000 dan 5000, atau "Intel Graphics" di laptop dan desktop), jadi prosesornya ikut dilihat.

Selain itu, angka kekuatannya perkiraan pembuat, bukan hasil ukur. Beberapa game yang syaratnya terlalu umum (misalnya Counter-Strike 2 yang cuma menulis "DirectX 11") memakai perkiraan di kolom `kira`.

VRAM grafis bawaan (dan pinjaman RAM-nya, GTT di Linux) dibaca lewat kotak tempel. Ukurannya nggak menaikkan nilai, karena nggak menambah kekuatan chip-nya. Browser nggak bisa membacanya. Lihat `logika/memori-grafis.js`.

Tipe RAM (DDR sampai DDR5, atau LPDDR) dicocokkan dengan prosesornya, dan menentukan saran upgrade: LPDDR nggak bisa ditambah, dan tiap tipe punya batas kapasitas. Di mesin yang bisa DDR4 atau DDR5, kekuatan grafis bawaan dikurangi 15% kalau RAM-nya DDR4, karena memorinya dipakai bersama. Angka 15% itu perkiraan. Lihat `logika/memori-ram.js`.

Situs MX Linux dan Lubuntu menolak dibaca program, jadi cek manual. Kubuntu dan Ubuntu Cinnamon nggak mencantumkan angka yang jelas, jadi yang dipakai perkiraan dan ditulis begitu di halaman.

## Grafis bawaan otomatis

`logika/igpu.js` menentukan grafis bawaan dari angka dan akhiran tipe prosesor, misalnya i5-8250U ke UHD 620, dan i5-12400F ke "nggak ada". Aturannya diuji terhadap 719 prosesor di tabel spesifikasi resmi AMD dan 1.213 prosesor Intel di dataset toUpperCase78/intel-processors. Kalau cuma generasinya yang dipilih, hasilnya perkiraan dan ditulis begitu di halaman.

## Tebakan prosesor dari browser

Browser nggak pernah menyebut nama prosesor. Yang terbaca cuma chip grafis (di Chrome dan Edge Windows lengkap dengan nomornya, misalnya `0x1636`) dan jumlah thread, bukan jumlah core. `logika/kandidat.js` mencocokkan keduanya: chip Renoir dengan 6 thread pasti Ryzen 5 4500U, sedangkan 12 thread di laptop menyisakan 4600U, 4650U, 4680U, dan 4600H. Kalau kandidatnya lebih dari satu, pengguna yang memilih. Status baterai cuma dilihat untuk membuang tipe PC meja. Untuk tipe yang pasti, pakai kotak tempel.

Browser juga nggak bisa membedakan Mac asli dari Hackintosh, dan jumlah thread di sana nggak bisa dipegang (Safari membatasinya, Chrome bisa melaporkan core fisik), jadi di macOS angkanya diabaikan. Perintah macOS di kotak tempel yang membedakannya: prosesor AMD atau driver VirtualSMC/FakeSMC berarti Hackintosh. Perintah ini sudah dicoba di satu Hackintosh (Ryzen, macOS 26), belum di Mac asli.

Yang nggak kebaca dari browser atau tempelan ditandai **belum diketahui**, bukan diisi seolah pasti. Hasilnya diberi tanda sementara, dan dihitung dengan anggapan yang umum: prosesor keluaran 2013–2017 dan SSD 256 GB. Isian yang sudah dimasukkan pengguna nggak ditimpa.

## Data yang diperbarui otomatis

Selama server menyala, pengecekan jalan sekali sehari. Kalau server baru dinyalakan setelah lama mati, pengecekannya langsung mengejar.

| Data | Sumber | Yang dilakukan |
| --- | --- | --- |
| Versi OS, tanggal rilis, akhir dukungan | endoflife.date | Langsung dipakai, termasuk nama semua edisinya |
| Syarat minimum OS | Situs resmi tiap OS | Dipakai kalau masuk akal dan terbaca sama di dua pengecekan berturut-turut |
| Syarat minimum dan yang disarankan tiap game | Steam | Sama seperti di atas |
| Status anti-cheat | Are We Anti-Cheat Yet | Cuma ditandai di halaman, karena jalan atau nggaknya perlu dilihat orang |

Zorin OS belum ada di endoflife.date, jadi versinya diubah manual. CachyOS, Arch, Bazzite, dan ChromeOS Flex rolling, jadi nggak punya nomor versi. Seri prosesor dan kartu grafis ada di database. Tipe baru dari seri yang sudah ada dikenali sendiri, dan seri yang benar-benar baru ditambah lewat usulan (lihat [ai.md](ai.md)).

Perintah manual:

```sh
cargo run --release -- cek               # bandingkan saja, cuma melapor
cargo run --release -- cek --terapkan    # langsung pakai semua yang berubah
cargo run --release -- cek --otomatis    # aturan yang sama dengan pengecekan harian
cargo run --release -- ekspor ../web/js/data/statis.js   # perbarui salinan statis
```

## Susunan kode

Frontend memakai ES module bawaan browser, tanpa alat build. Kodenya dibagi per lapis, dan tiap lapis cuma boleh mengimpor lapis di atasnya di tabel ini. `tes/lapisan.test.js` yang menjaganya.

| Lapis di `web/js/` | Tugas | Isinya |
| --- | --- | --- |
| `util.js` | Fungsi kecil | Tulis angka, tanggal, dan mengamankan teks untuk HTML |
| `data/` | Isi dan daftar pilihan, tanpa aturan | `gudang` (semua data dari database, termasuk `prosesor`, `grafis`, `aplikasi`, kebiasaan, setelan, dan skor kekuatan), `statis` (salinannya), `pertanyaan`, `aplikasi`, `jalur-game`, `kandidat`, `perintah` |
| `logika/` | Hitungan murni, nggak menyentuh halaman | `skor` dan `faktor` (rumus), `edisi` (distro + desktop), `aplikasi`, `game`, `perangkat`, `igpu`, `tenaga`, `memori-grafis`, `memori-ram`, `baca-nama`, `pola`, `baca-spek`, `kandidat`, `os-kini`, `bentuk` (laptop atau PC), `warna` |
| `keadaan.js` | Jawaban pengguna dan kabar kalau berubah | |
| `layanan/` | Hubungan ke luar | `server` (backend), `simpanan` (localStorage), `browser` (petunjuk spek) |
| `tampilan/` | Menggambar halaman dan menangkap klik | Satu berkas per bagian halaman, digabung di `semua` |
| `main.js` | Titik mulai | |

Alurnya satu arah: klik mengubah `keadaan`, lalu `kabari()` membuat semua bagian digambar ulang dari hasil `hitung()`. Contoh menambah faktor skor baru: tulis satu fungsi di `logika/faktor.js`, lalu panggil di `logika/skor.js`.

Gaya dibagi juga di `web/css/`: `dasar` (palet), `hero`, `form`, `laci`, `hasil`, `efek` (kaca, wallpaper, dan gerakan kecil), dan `layar-kecil` yang harus paling akhir. Latar bagian hasil memakai warna wallpaper OS yang menang, dan `logika/warna.js` menggelapkannya sampai teks putih tetap terbaca.

Menjalankan tes frontend (Node 22 ke atas, tanpa memasang apa pun): `npm run tes`

| Backend | Isi |
| --- | --- |
| `backend/src/main.rs` | Server dan perintah |
| `backend/src/db.rs` | SQLite: tabel, isi awal, simpan hasil |
| `backend/src/cek.rs` | Pembanding data dengan situs resmi, Steam, dan endoflife.date |
| `backend/src/aplikasi.rs` | Memeriksa usulan skor, aplikasi, dan jalurnya |
| `backend/src/distro.rs` | Memeriksa usulan OS dan distro baru |
| `backend/src/kebiasaan.rs` | Memeriksa usulan kebiasaan pakai |
| `backend/src/setelan.rs` | Memeriksa usulan angka saran RAM, batas DDR, dan keterangan jalur game |
| `backend/src/rapi.rs` | Merapikan isi usulan dan menyatukan pesan salahnya |
| `backend/src/aturan.rs` | Aturan kerja AI |
| `backend/src/usulan.rs` | Memeriksa dan menerima usulan data |
| `backend/src/mcp.rs` | Server MCP untuk aplikasi AI |
| `backend/data/*.json` | Isi awal database. Kalau diubah, naikkan `VERSI_DATA` di `db.rs` (`VERSI_PERANGKAT` untuk prosesor dan grafis, `VERSI_SKOR` untuk skor dan aplikasi), lalu `ekspor` lagi. |

`hermes/` berisi perintah chat untuk Hermes Agent, dijelaskan di [ai.md](ai.md).

## API

| Alamat | Guna |
| --- | --- |
| `GET /api/data` | Data OS, desktop, game, aplikasi, kebiasaan, setelan, perangkat, skor, dan sumbernya |
| `POST /api/hasil` | Simpan jawaban, balasannya kode 8 huruf |
| `GET /api/hasil/{kode}` | Buka jawaban yang disimpan |
| `GET /api/sehat` | Cek server hidup |

Jawaban baru dikirim kalau pengguna menekan "Simpan dan bagikan". Nama perangkat dan OS yang sedang dipakai nggak ikut. Hasil dihapus setelah 180 hari.
