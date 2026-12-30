# Bootik

Namanya dari boot dan butik: speknya diukur dulu, baru dicarikan OS yang pas. Nama folder, program, dan database-nya tetap `pasang-os-apa`.

Web buat cari OS atau distro Linux yang cocok, dari spek komputer dan pemakaian sehari-hari. Setiap rekomendasi disertai alasan, hitungan skor, dan jalan keluar buat aplikasi atau game yang nggak punya versi Linux.

## Masalahnya

Banyak komputer lama nggak lolos syarat Windows 11, sementara pilihan distro Linux terlalu banyak buat orang awam. Web ini memperkecil pilihan itu jadi satu jawaban utama dan beberapa cadangan.

## Cara menjalankan

**Tanpa backend.** Taruh isi folder `web/` di hosting statis seperti GitHub Pages, atau jalankan di komputer sendiri:

```sh
npx serve web        # atau: python -m http.server --directory web
```

Data dibaca dari `js/data/statis.js`. Semua fitur jalan kecuali "Simpan dan bagikan". Klik dua kali `index.html` nggak bisa, karena browser menolak memuat modul JavaScript dari berkas lokal.

**Dengan backend.** Butuh Rust dan compiler C (SQLite ikut dikompilasi).

```sh
cd backend
cargo run --release
```

Lalu buka http://127.0.0.1:8080. Database `pasang-os-apa.db` dibuat otomatis.

| Environment | Bawaan | Guna |
| --- | --- | --- |
| `ALAMAT` | `127.0.0.1:8080` | Alamat server. Kalau mau dibuka publik, taruh di belakang reverse proxy yang punya HTTPS dan batas permintaan. |
| `DB` | `pasang-os-apa.db` | Lokasi database |
| `WEB` | `../web` | Folder halaman web |
| `CEK_HARI` | `1` | Jarak pengecekan otomatis, dalam hari. 0 berarti mati. |

## Data yang diperbarui otomatis

Selama server menyala, pengecekan jalan sekali sehari. Kalau server baru dinyalakan setelah lama mati, pengecekannya langsung mengejar.

| Data | Sumber | Yang dilakukan |
| --- | --- | --- |
| Versi OS, tanggal rilis, akhir dukungan | endoflife.date | Langsung dipakai, termasuk nama semua edisinya |
| Syarat minimum OS | Situs resmi tiap OS | Dipakai kalau masuk akal dan terbaca sama di dua pengecekan berturut-turut |
| Syarat minimum dan yang disarankan tiap game | Steam | Sama seperti di atas |
| Status anti-cheat | Are We Anti-Cheat Yet | Cuma ditandai di halaman, karena jalan atau nggaknya perlu dilihat orang |

Zorin OS belum ada di endoflife.date, jadi versinya diubah manual. CachyOS, Arch, Bazzite, dan ChromeOS Flex rolling, jadi nggak punya nomor versi. Seri prosesor dan kartu grafis ada di database. Tipe baru dari seri yang sudah ada dikenali sendiri, dan seri yang benar-benar baru ditambah lewat usulan (lihat di bawah).

Perintah manual:

```sh
cargo run --release -- cek               # bandingkan saja, cuma melapor
cargo run --release -- cek --terapkan    # langsung pakai semua yang berubah
cargo run --release -- cek --otomatis    # aturan yang sama dengan pengecekan harian
cargo run --release -- ekspor ../web/js/data/statis.js   # perbarui salinan statis
```

## Dibantu AI lewat MCP

Sebagian data nggak bisa dibaca mesin: situs yang menolak program, game di luar Steam, dan syarat setelah OS ganti versi utama. Untuk itu backend punya server MCP yang bisa disambungkan ke aplikasi AI. Nggak perlu API key di aplikasi ini.

| Alat | Gunanya |
|---|---|
| `baca_aturan` | Aturan kerja darimu, dibaca AI di awal |
| `giliran_cek` | Game di luar Steam yang paling lama belum dicek, tanpa yang dicek 7 hari terakhir |
| `perlu_ditinjau`, `lihat_data` | Yang bermasalah, dan isi data sekarang |
| `usulkan` | Kirim perubahan untuk kamu setujui |
| `tandai_dicek` | Catat bahwa satu game sudah dicek dan nggak berubah |

Nggak ada alat untuk mengubah data atau aturan langsung. Usulannya diperiksa (jenis kolom, batas angka, alamat sumber). Kolom yang sama dengan data sekarang dibuang, usulan untuk game yang sama digabung, dan usulan yang persis sama dengan yang pernah ditolak nggak masuk lagi. Sisanya menunggu persetujuanmu:

```sh
cargo run --release -- usulan             # lihat yang menunggu
cargo run --release -- usulan terima 3
cargo run --release -- usulan tolak 3
```

Aturannya disimpan di database dan bisa kamu ubah kapan saja:

```sh
cargo run --release -- aturan                      # lihat semua
cargo run --release -- aturan tambah "teksnya"
cargo run --release -- aturan ubah 3 "teks barunya"
cargo run --release -- aturan hapus 3
cargo run --release -- aturan bawaan yakin         # kembali ke aturan bawaan
```

Untuk Hermes Agent, `sh hermes/pasang.sh` menambah perintah chat `/usulan`, `/terima`, `/tolak`, dan `/aturan`. Perintah itu jalan tanpa lewat AI.

Menyambungkan ke Claude Code (pakai path lengkap):

```sh
claude mcp add --env DB=/path/ke/pasang-os-apa.db --transport stdio pasang-os-apa -- /path/ke/backend/target/release/pasang-os-apa mcp
```

Untuk Claude Desktop, tambahkan di `claude_desktop_config.json`, lalu tutup dan buka lagi aplikasinya:

```json
{ "mcpServers": { "pasang-os-apa": { "command": "/path/ke/backend/target/release/pasang-os-apa", "args": ["mcp"], "env": { "DB": "/path/ke/pasang-os-apa.db" } } } }
```

Untuk Hermes Agent, tambahkan di `~/.hermes/config.yaml`, lalu ketik `/reload-mcp`:

```yaml
model:
  default: gemini-3.5-flash-lite
  provider: gemini

mcp_servers:
  pasang-os-apa:
    command: "/path/ke/backend/target/release/pasang-os-apa"
    args: ["mcp"]
    env:
      DB: "/path/ke/pasang-os-apa.db"
```

Kunci Gemini ditaruh di `~/.hermes/.env` sebagai `GOOGLE_API_KEY`, jangan ikut di-commit.

`perlu_ditinjau` dan `lihat_data` menyertakan alamat situs resminya. Untuk game Steam alamatnya disusun dari nomor aplikasinya, sisanya dari kolom `situs` di `backend/data/game.json`. Kalau usulan disetujui, alamat sumbernya disimpan jadi rujukan berikutnya.

Yang bisa diusulkan: syarat OS, syarat game, game baru, seri prosesor, dan seri kartu grafis. Seri baru membawa `pola`, yaitu bentuk namanya dengan `#` untuk angka yang bebas, misalnya `ryzen # 11###`. Dari situ laci, kotak tempel, dan pembaca perangkat langsung mengenalinya tanpa mengubah kode.

Contoh permintaan: "Cek 4 game yang paling lama belum dicek" atau "Tambahkan game ini: Hades, Celeste". Langkah lengkapnya sudah ada di aturan.

Usulan yang diterima tersimpan di database. Kalau nanti `VERSI_DATA` dinaikkan, tabel OS dan game diisi ulang dari `backend/data/`, jadi salin dulu yang mau dipertahankan ke sana. Seri prosesor dan grafis yang ditambahkan lewat usulan nggak ikut terhapus.

## Cara menilai game lancar atau tidak

`logika/tenaga.js` mengubah nama prosesor dan kartu grafis jadi angka perkiraan (GTX 1060 6 GB = 100, i5-8400 = 100), lalu `logika/game.js` membandingkannya dengan syarat resmi game:

- **Di bawah syarat minimum:** RAM, kartu grafis, atau prosesornya jelas kurang.
- **Jalan, setelan rendah sampai sedang:** lolos minimum, belum sampai yang disarankan.
- **Harusnya lancar:** memenuhi yang disarankan. Ini bukan jaminan FPS.

Angka kekuatannya perkiraan pembuat, bukan hasil ukur. Beberapa game yang syaratnya terlalu umum (misalnya Counter-Strike 2 yang cuma menulis "DirectX 11") memakai perkiraan di kolom `kira`.

Situs MX Linux dan Lubuntu menolak dibaca program, jadi cek manual. Kubuntu dan Ubuntu Cinnamon nggak mencantumkan angka yang jelas, jadi yang dipakai perkiraan dan ditulis begitu di halaman.

## Isi folder

Frontend memakai ES module bawaan browser, tanpa alat build. Kodenya dibagi per lapis, dan tiap lapis cuma boleh mengimpor lapis di atasnya di tabel ini. `tes/lapisan.test.js` yang menjaganya.

| Lapis di `web/js/` | Tugas | Isinya |
| --- | --- | --- |
| `util.js` | Fungsi kecil | Tulis angka, tanggal, dan mengamankan teks untuk HTML |
| `data/` | Isi dan daftar pilihan, tanpa aturan | `gudang` (semua data dari database, termasuk `prosesor` dan `grafis`), `statis` (salinannya), `pertanyaan`, `aplikasi`, `jalur-game`, `kandidat`, `kekuatan`, `perintah` |
| `logika/` | Hitungan murni, nggak menyentuh halaman | `skor` dan `faktor` (rumus), `edisi` (distro + desktop), `aplikasi`, `game`, `perangkat`, `igpu`, `tenaga`, `baca-nama`, `pola`, `baca-spek`, `kandidat`, `os-kini`, `bentuk` (laptop atau PC) |
| `keadaan.js` | Jawaban pengguna dan kabar kalau berubah | |
| `layanan/` | Hubungan ke luar | `server` (backend), `simpanan` (localStorage), `browser` (petunjuk spek) |
| `tampilan/` | Menggambar halaman dan menangkap klik | Satu berkas per bagian halaman, digabung di `semua` |
| `main.js` | Titik mulai | |

Alurnya satu arah: klik mengubah `keadaan`, lalu `kabari()` membuat semua bagian digambar ulang dari hasil `hitung()`. Contoh menambah faktor skor baru: tulis satu fungsi di `logika/faktor.js`, lalu panggil di `logika/skor.js`.

Gaya dibagi juga di `web/css/`: `dasar` (palet), `hero`, `form`, `laci`, `hasil`, dan `layar-kecil` yang harus paling akhir.

Menjalankan tes frontend (Node 22 ke atas, tanpa memasang apa pun): `npm run tes`

| Backend | Isi |
| --- | --- |
| `backend/src/main.rs` | Server dan perintah |
| `backend/src/db.rs` | SQLite: tabel, isi awal, simpan hasil |
| `backend/src/cek.rs` | Pembanding data dengan situs resmi, Steam, dan endoflife.date |
| `backend/src/aturan.rs` | Aturan kerja AI |
| `hermes/` | Perintah chat untuk Hermes Agent |
| `backend/src/usulan.rs` | Memeriksa dan menerima usulan data |
| `backend/src/mcp.rs` | Server MCP untuk aplikasi AI |
| `backend/data/*.json` | Isi awal database. Kalau diubah, naikkan `VERSI_DATA` di `db.rs` (`VERSI_PERANGKAT` untuk prosesor dan grafis), lalu `ekspor` lagi. |

## Cara skornya dihitung

1. Tiap OS mulai dari 30 poin. OS yang nggak lolos syarat minimum dicoret.
2. Slider kebiasaan bernilai 0 sampai 3. Nilai pemakaian adalah rata-rata berbobot, jadi yang "Tiap hari" dihitung tiga kali yang "Jarang". Sumbangannya sampai 45 poin.
3. RAM menyumbang sampai 15 poin, lalu disk, prosesor, kartu grafis, pengalaman, dan selera desktop.
4. Tiap aplikasi dan game dicarikan jalan keluarnya. Potongannya dikali tingkat pentingnya. Cuma yang "Wajib" yang bisa mencoret OS.
5. Tiap distro dinilai per desktop, lalu diambil yang terbaik.

Semua faktor tampil di "lihat hitungannya". Nilai pemakaian, batas RAM yang lega, bobot slider, dan perkiraan kekuatan perangkat adalah penilaian pembuat, bukan angka resmi.

## Grafis bawaan otomatis

`logika/igpu.js` menentukan grafis bawaan dari angka dan akhiran tipe prosesor, misalnya i5-8250U ke UHD 620, dan i5-12400F ke "nggak ada". Aturannya diuji terhadap 719 prosesor di tabel spesifikasi resmi AMD dan 1.213 prosesor Intel di dataset toUpperCase78/intel-processors. Kalau cuma generasinya yang dipilih, hasilnya perkiraan dan ditulis begitu di halaman.

## Tebakan prosesor dari browser

Browser nggak pernah menyebut nama prosesor. Yang terbaca cuma chip grafis (di Chrome dan Edge Windows lengkap dengan nomornya, misalnya `0x1636`) dan jumlah thread, bukan jumlah core. `logika/kandidat.js` mencocokkan keduanya: chip Renoir dengan 6 thread pasti Ryzen 5 4500U, sedangkan 12 thread di laptop menyisakan 4600U, 4650U, 4680U, dan 4600H. Kalau kandidatnya lebih dari satu, pengguna yang memilih. Status baterai cuma dilihat untuk membuang tipe PC meja. Untuk tipe yang pasti, pakai kotak tempel.

## API

| Alamat | Guna |
| --- | --- |
| `GET /api/data` | Data OS, desktop, game, dan sumbernya |
| `POST /api/hasil` | Simpan jawaban, balasannya kode 8 huruf |
| `GET /api/hasil/{kode}` | Buka jawaban yang disimpan |
| `GET /api/sehat` | Cek server hidup |

Jawaban baru dikirim kalau pengguna menekan "Simpan dan bagikan". Nama perangkat dan OS yang sedang dipakai nggak ikut. Hasil dihapus setelah 180 hari.

## Bantuan yang dipakai

- Bootstrap 5.3.3, font Gabarito dan Instrument Sans dari Google Fonts
- Rust dengan axum, tokio, tower-http, rusqlite, serde_json, regex, ureq, dan getrandom
- Data: situs resmi tiap OS, endoflife.date, spesifikasi prosesor AMD, dataset toUpperCase78/intel-processors (cuma buat pengujian), Steam, ProtonDB, Are We Anti-Cheat Yet, WineHQ AppDB, CodeWeavers, dan ComputingForGeeks
- Claude (AI) buat menulis kode, mencari data, dan menguji
