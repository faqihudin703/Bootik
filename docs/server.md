# Memasang di server

Contoh untuk Linux dengan systemd dan nginx. Halaman web dilayani nginx, backend cuma mendengar di localhost.

## 1. Program dan user

```sh
cd backend && cargo build --release && cd ..
sudo useradd --system --shell /usr/sbin/nologin pasangos
sudo install -m755 backend/target/release/pasang-os-apa /usr/local/bin/pasang-os-apa
sudo mkdir -p /var/www/bootik
sudo cp -r web/. /var/www/bootik/
```

## 2. Layanan

Simpan sebagai `/etc/systemd/system/pasang-os-apa.service`:

```ini
[Unit]
Description=Bootik
Wants=network-online.target
After=network-online.target

[Service]
User=pasangos
Environment=ALAMAT=127.0.0.1:8080
Environment=DB=/var/lib/pasang-os-apa/data.db
Environment=WEB=/var/www/bootik
ExecStart=/usr/local/bin/pasang-os-apa
StateDirectory=pasang-os-apa
Restart=on-failure
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
PrivateTmp=true

[Install]
WantedBy=multi-user.target
```

```sh
sudo systemctl daemon-reload
sudo systemctl enable --now pasang-os-apa
curl http://127.0.0.1:8080/api/sehat
```

## 3. nginx

Baris `limit_req_zone` ditaruh di dalam blok `http`, sisanya di blok situsmu:

```nginx
limit_req_zone $binary_remote_addr zone=bootik:10m rate=5r/s;

server {
    listen 80;
    server_name contoh.id;
    root /var/www/bootik;
    index index.html;

    location /api/ {
        limit_req zone=bootik burst=20 nodelay;
        proxy_pass http://127.0.0.1:8080;
        proxy_set_header Host $host;
    }
}
```

Tambahkan HTTPS lewat certbot, atau pakai Cloudflare Tunnel yang diarahkan ke nginx. Di belakang tunnel, semua pengunjung terlihat dari satu alamat, jadi atur `real_ip_header CF-Connecting-IP` dulu supaya batas permintaannya dihitung per orang.

## Memperbarui

```sh
sudo systemctl stop pasang-os-apa
sudo cp -r /var/lib/pasang-os-apa ~/cadangan-bootik
sudo install -m755 backend/target/release/pasang-os-apa /usr/local/bin/pasang-os-apa
sudo cp -r web/. /var/www/bootik/
sudo systemctl start pasang-os-apa
```

Salin foldernya, bukan cuma `data.db`. SQLite menaruh perubahan terbaru di `data.db-wal`, jadi cadangan tanpa berkas itu bisa ketinggalan. Untuk mengembalikannya:

```sh
sudo systemctl stop pasang-os-apa
sudo sh -c 'rm -f /var/lib/pasang-os-apa/data.db*'
sudo sh -c "cp $HOME/cadangan-bootik/data.db* /var/lib/pasang-os-apa/"
sudo chown -R pasangos: /var/lib/pasang-os-apa
sudo systemctl start pasang-os-apa
```

Data yang sudah disetujui tetap ada, selama `VERSI_DATA` di `backend/src/db.rs` nggak dinaikkan.
