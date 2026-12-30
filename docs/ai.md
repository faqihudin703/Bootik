# Memperbarui data dengan bantuan AI

Sebagian data nggak bisa dibaca mesin: situs yang menolak program, game di luar Steam, dan syarat setelah OS ganti versi utama. Untuk itu backend punya server MCP yang bisa disambungkan ke aplikasi AI. Nggak perlu API key di aplikasi ini.

| Alat | Gunanya |
|---|---|
| `baca_aturan` | Aturan kerja darimu, dibaca AI di awal |
| `giliran_cek` | Game di luar Steam yang paling lama belum dicek, tanpa yang dicek 7 hari terakhir |
| `perlu_ditinjau`, `lihat_data` | Yang bermasalah, dan isi data sekarang |
| `usulkan` | Kirim perubahan untuk kamu setujui |
| `tandai_dicek` | Catat bahwa satu game sudah dicek dan nggak berubah |

Nggak ada alat untuk mengubah data atau aturan langsung. Usulannya diperiksa (jenis kolom, batas angka, alamat sumber). Kolom yang sama dengan data sekarang dibuang, usulan untuk game yang sama digabung, dan usulan dengan isi dan sumber yang sama dengan yang pernah ditolak nggak masuk lagi. Halaman Intel, AMD, dan NVIDIA nggak diterima sebagai sumber syarat game. Sisanya menunggu persetujuanmu:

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

## Menyambungkan

Claude Code (pakai path lengkap):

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

Kalau backend dipasang sebagai layanan seperti di [server.md](server.md), database-nya milik user `pasangos`. Buat perintah kecil supaya Hermes menyambung lewat user itu:

```sh
printf '#!/bin/sh\nDB=/var/lib/pasang-os-apa/data.db exec /usr/local/bin/pasang-os-apa mcp\n' | sudo tee /usr/local/bin/pasang-os-apa-mcp >/dev/null
sudo chmod 755 /usr/local/bin/pasang-os-apa-mcp
echo "$USER ALL=(pasangos) NOPASSWD: /usr/local/bin/pasang-os-apa-mcp" | sudo tee /etc/sudoers.d/pasang-os-apa-mcp >/dev/null
sudo chmod 440 /etc/sudoers.d/pasang-os-apa-mcp
sudo visudo -c
```

Lalu di `config.yaml`:

```yaml
mcp_servers:
  pasang-os-apa:
    command: "sudo"
    args: ["-n", "-u", "pasangos", "/usr/local/bin/pasang-os-apa-mcp"]
```

## Menyetujui lewat chat

Kalau backend sudah dipasang sebagai layanan seperti di [server.md](server.md), jalankan ini sebagai user Hermes:

```sh
sh hermes/pasang.sh
hermes gateway restart
```

| Perintah | Guna |
| --- | --- |
| `/usulan` | Lihat usulan yang menunggu |
| `/terima 3 4`, `/tolak 5` | Putuskan satu atau beberapa usulan |
| `/aturan` | Lihat aturan kerja AI |
| `/aturan tambah ...`, `/aturan ubah 3 ...`, `/aturan hapus 3` | Ubah aturannya |

Perintah ini dijalankan langsung oleh plugin, tanpa lewat AI. Bot-nya sebaiknya nggak punya tool terminal, supaya AI nggak gampang menyetujui usulannya sendiri:

```sh
hermes tools disable terminal code_execution --platform telegram
```

## Yang perlu diketahui

`perlu_ditinjau` dan `lihat_data` menyertakan alamat situs resminya. Untuk game Steam alamatnya disusun dari nomor aplikasinya, sisanya dari kolom `situs` di `backend/data/game.json`. Kalau usulan disetujui, alamat sumbernya disimpan jadi rujukan berikutnya.

Yang bisa diusulkan: syarat OS, syarat game, game baru, seri prosesor, dan seri kartu grafis. Seri baru membawa `pola`, yaitu bentuk namanya dengan `#` untuk angka yang bebas, misalnya `ryzen # 11###`. Dari situ laci, kotak tempel, dan pembaca perangkat langsung mengenalinya tanpa mengubah kode.

Contoh permintaan: "Cek 4 game yang paling lama belum dicek" atau "Tambahkan game ini: Hades, Celeste". Langkah lengkapnya sudah ada di aturan.

Usulan yang diterima tersimpan di database. Kalau nanti `VERSI_DATA` dinaikkan, tabel OS dan game diisi ulang dari `backend/data/`, jadi salin dulu yang mau dipertahankan ke sana. Seri prosesor dan grafis yang ditambahkan lewat usulan nggak ikut terhapus.
