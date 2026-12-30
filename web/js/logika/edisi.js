/* Merakit edisi: distro + tampilan desktop.

   Satu distro bisa punya banyak edisi (KDE, GNOME, Xfce, ...).
   Rumus skor menilai semuanya, lalu menampilkan yang paling pas.
   Datanya di backend/data/desktop.json dan edisi.json:
     nyaman : RAM laptop (GB) yang enak buat harian (penilaian penulis)
     berat  : 1 ringan, 2 sedang, 3 berat
     hemat  : sengaja dibuat sederhana dan irit
     gaya   : selera yang cocok (lihat PILIHAN.gaya)
     idle   : RAM terpakai saat diam, MB. Hasil ukur ComputingForGeeks
              di Ubuntu 26.04.1 dengan RAM 4 GB, Oktober 2026 */
import { DESKTOP, EDISI } from "../data/gudang.js";
import { tulisTanggal } from "../util.js";

export function rakitEdisi(os) {
  const daftar = EDISI[os.id];
  if (!daftar) return [{ ...os, kunci: os.id }];
  return Object.entries(daftar).map(([id, isi], i) => {
    const d = DESKTOP[id];
    // Desktop minimalis sedikit mengurangi kelengkapan, yang serba keyboard nggak cocok buat keluarga
    const guna = Object.fromEntries(Object.entries(os.guna).map(([g, n]) =>
      [g, g === "server" ? n : Math.max(0, g === "keluarga" && d.level === 3 ? 0 : n - (d.hemat ? 0.7 : 0))]));
    return {
      ...os, guna, nyaman: d.nyaman, berat: d.berat, hemat: !!d.hemat, versi: d.t, gaya: d.gaya, ...isi,
      kunci: `${os.id}-${id}`, desktop: id, andalan: i === 0, levelDistro: os.level, level: Math.max(os.level, d.level), idle: d.idle,
      namaDesktop: isi.namaDesktop || d.t, ketDesktop: isi.ketDesktop || d.k,
      layar: { ...os.layar, bar: isi.bar || d.bar }
    };
  });
}

/* Kalimat syarat dibuat dari angkanya, supaya nggak pernah beda dengan yang dihitung */
export function tulisSyarat(os) {
  const angkaGB = n => n < 1 ? `${n * 1024} MB` : `${String(n).replace(".", ",")} GB`;
  const inti = `RAM ${angkaGB(os.min.ram)} dan disk ${angkaGB(os.min.disk)}`;
  return os.perkiraan ? `Nggak ada angka resmi yang jelas. Perkiraanku ${inti}.` : `${inti}${os.tambahan ? `, ${os.tambahan}` : ""}.`;
}

/* Tanggal rilis dan sisa dukungan. Datanya dari endoflife.date lewat backend. */
export function tulisRilis(os, kini = new Date()) {
  if (os.rolling) return "Rolling, jadi nggak ada nomor versi. Cukup update rutin.";
  const r = os.rilis;
  if (!r) return "";
  const hari = (kini - new Date(`${r.tanggal}T00:00`)) / 864e5;
  return `Versi ${r.poin || r.versi}, rilis ${tulisTanggal(r.tanggal)}${r.habis ? ` dan didukung sampai ${tulisTanggal(r.habis)}` : ""}.` +
    (hari < 45 ? " Masih baru banget. Kalau mau paling aman, tunggu beberapa minggu." : "") +
    (os.syaratDari ? ` Syarat minimumnya masih dari versi ${os.syaratDari}, belum dicek ulang.` : "");
}
