#!/bin/sh
# Memasang perintah chat /usulan, /terima, /tolak, /hapus, dan /aturan untuk Hermes Agent.
# Jalankan sebagai user yang menjalankan Hermes, bukan root: sh hermes/pasang.sh
set -eu
cd "$(dirname "$0")"
[ "$(id -u)" -ne 0 ] || [ "${1:-}" = "--root" ] || { echo "Jalankan sebagai user Hermes. Kalau Hermes-nya memang jalan sebagai root: sh pasang.sh --root"; exit 1; }
command -v hermes >/dev/null || { echo "Perintah hermes nggak ketemu"; exit 1; }
[ -x /usr/local/bin/pasang-os-apa ] || { echo "Pasang dulu program/pasang-os-apa ke /usr/local/bin"; exit 1; }

sementara=$(mktemp -d)
trap 'rm -rf "$sementara"' EXIT
for p in usulan aturan; do
  printf '#!/bin/sh\nDB=/var/lib/pasang-os-apa/data.db exec /usr/local/bin/pasang-os-apa %s "$@"\n' "$p" > "$sementara/$p"
  sudo install -m755 "$sementara/$p" "/usr/local/bin/pasang-os-apa-$p"
done

# User ini cuma boleh menjalankan dua perintah itu sebagai pasangos
echo "$(id -un) ALL=(pasangos) NOPASSWD: /usr/local/bin/pasang-os-apa-usulan, /usr/local/bin/pasang-os-apa-aturan" > "$sementara/izin"
sudo visudo -cqf "$sementara/izin"
sudo install -m440 "$sementara/izin" /etc/sudoers.d/pasang-os-apa-chat

tujuan="${HERMES_HOME:-$HOME/.hermes}/plugins/pasang-os-apa"
mkdir -p "$tujuan"
cp plugin/plugin.yaml plugin/__init__.py "$tujuan/"
hermes plugins enable pasang-os-apa --no-allow-tool-override

sudo -n -u pasangos /usr/local/bin/pasang-os-apa-aturan >/dev/null && echo "Terpasang. Sekarang jalankan: hermes gateway restart"
