# Bootik

Web untuk mencari OS atau distro Linux yang cocok, dari spek komputer dan pemakaian sehari-hari. Namanya dari *boot* dan *butik*: speknya diukur dulu, baru dicarikan OS yang pas.

![Halaman awal Bootik](docs/awal.png)

## Masalahnya

Banyak komputer lama nggak lolos syarat Windows 11, sementara pilihan distro Linux terlalu banyak untuk orang awam. Bootik memperkecilnya jadi satu jawaban utama dan beberapa cadangan, lengkap dengan alasannya.

![Contoh hasil rekomendasi](docs/hasil.png)

## Yang bisa dilakukan

- **Mengisi spek dengan tiga cara:** pilih sendiri, baca dari browser, atau tempel teks dari aplikasi info sistem.
- **Menjelaskan alasannya.** Skor tiap OS bisa dibuka rinciannya, bukan cuma angka akhir.
- **Mencarikan jalan keluar aplikasi.** Butuh Microsoft Office tapi RAM cuma 2 GB? Ada pengganti atau cara lewat Wine.
- **Memilih kebiasaan pakai** dari daftar, lalu mengatur seberapa sering.
- **Menilai game.** Spekmu dibandingkan dengan syarat resminya, lalu dicek bisa jalan di Linux atau nggak.
- **Menyarankan upgrade** kalau memang ada pengaruhnya.
- **Distronya bisa ditambah** lewat bot, misalnya Manjaro atau Kali Linux, tanpa mengubah kode.
- **Memperbarui data sendiri** tiap hari dari situs resmi OS, Steam, dan endoflife.date.

Di macOS, tempel spek juga membedakan Hackintosh dari Mac asli. Gambar ini dari satu Hackintosh (Ryzen 5 PRO 4650U) di Safari. Di Mac asli belum dicoba.

![Hasil tempel spek dari Hackintosh di Safari](docs/hackintosh.png)

## Mencoba di komputer sendiri

**Halamannya saja**, tanpa backend:

```sh
npx serve web        # atau: python -m http.server --directory web
```

Semua fitur jalan kecuali "Simpan dan bagikan". Jangan buka `index.html` dengan klik dua kali, karena browser menolak memuat modul JavaScript dari berkas lokal.

**Lengkap dengan backend.** Butuh Rust dan compiler C.

```sh
cd backend
cargo run --release
```

Buka http://127.0.0.1:8080. Database-nya dibuat otomatis.

| Environment | Bawaan | Guna |
| --- | --- | --- |
| `ALAMAT` | `127.0.0.1:8080` | Alamat server |
| `DB` | `pasang-os-apa.db` | Lokasi database |
| `WEB` | `../web` | Folder halaman web |
| `CEK_HARI` | `1` | Jarak pengecekan data otomatis, dalam hari. 0 berarti mati. |

Folder program dan database-nya memakai nama lama, `pasang-os-apa`.

## Menjalankan tes

```sh
npm run tes                  # frontend, butuh Node 22 ke atas
cd backend && cargo test     # backend
```

## Dokumen lain

- [Cara kerja](docs/cara-kerja.md): rumus skor, penilaian game, susunan kode, dan API
- [Memperbarui data dengan bantuan AI](docs/ai.md): server MCP, aturan kerja, dan persetujuan lewat chat
- [Memasang di server](docs/server.md): systemd dan nginx

## Batasannya

Nilai pemakaian, batas RAM yang lega, dan kekuatan prosesor atau kartu grafis adalah perkiraan pembuat, bukan hasil ukur. "Harusnya lancar" bukan jaminan FPS. Sebelum memasang OS baru, cadangkan data dan coba dulu lewat live USB.

## Bantuan yang dipakai

- Bootstrap 5.3.3, font Gabarito dan Instrument Sans dari Google Fonts
- Rust dengan axum, tokio, tower-http, rusqlite, serde_json, regex, ureq, dan getrandom
- Data: situs resmi tiap OS, endoflife.date, spesifikasi prosesor AMD, dataset toUpperCase78/intel-processors (cuma untuk pengujian), Steam, ProtonDB, Are We Anti-Cheat Yet, WineHQ AppDB, CodeWeavers, ComputingForGeeks, serta skor 3DMark dari technical.city dan notebookcheck.net
- Hermes Agent dengan Gemini, untuk mengusulkan pembaruan data lewat Telegram. Semua usulan disetujui manual.
- Claude (AI) untuk menulis sebagian besar kode dan dokumentasi, mencari data, dan menguji
