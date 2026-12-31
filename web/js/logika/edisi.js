/* Merakit edisi: distro + tampilan desktop.

   Satu distro bisa punya banyak edisi (KDE, GNOME, Xfce, ...).
   Rumus skor menilai semuanya, lalu menampilkan yang paling pas.
   Datanya di backend/data/desktop.json dan edisi.json:
     nyaman : RAM laptop (GB) yang enak buat harian (penilaian penulis)
     berat  : 1 ringan, 2 sedang, 3 berat
     hemat  : sengaja dibuat sederhana dan irit
     gaya   : selera yang cocok (lihat PILIHAN.gaya)
     server : tanpa tampilan desktop, cuma ditawarkan buat server
     idle   : RAM terpakai saat diam, MB. Hasil ukur ComputingForGeeks
              di Ubuntu 26.04.1 dengan RAM 4 GB, Oktober 2026 */
import { DESKTOP, EDISI, KEBIASAAN } from "../data/gudang.js";
import { tulisTanggal } from "../util.js";

/* Tanpa desktop, yang masih berguna cuma server dan kerja lewat terminal */
const gunaServer = g => ({ ...Object.fromEntries(Object.keys(g).map(k => [k, 0])), server: Math.min(10, g.server + 0.5), koding: Math.min(6, g.koding), keamanan: Math.min(6, g.keamanan) });

/* Kebiasaan tambahan nggak punya nilai sendiri: rata-rata dari kebiasaan dasar di campurannya */
function denganTambahan(guna, id) {
  const h = { ...guna };
  for (const k of KEBIASAAN) if (k.campuran?.length)
    h[k.id] = Math.max(0, Math.min(10, k.campuran.reduce((n, g) => n + (guna[g] ?? 5), 0) / k.campuran.length + (k.geser?.[id] || 0)));
  return h;
}

export function rakitEdisi(asal) {
  const os = { ...asal, guna: { keamanan: 5, ...asal.guna } };   // kebiasaan ini baru, database lama belum tentu punya
  const daftar = EDISI[os.id];
  if (!daftar) return [{ ...os, guna: denganTambahan(os.guna, os.id), kunci: os.id }];
  return Object.entries(daftar).map(([id, isi], i) => {
    const d = DESKTOP[id];
    // Desktop minimalis sedikit mengurangi kelengkapan, yang serba keyboard nggak cocok buat keluarga
    const guna = d.server ? gunaServer(os.guna) : Object.fromEntries(Object.entries(os.guna).map(([g, n]) =>
      [g, g === "server" ? n : Math.max(0, g === "keluarga" && d.level === 3 ? 0 : n - (d.hemat ? 0.7 : 0))]));
    return {
      ...os, guna: denganTambahan(guna, os.id), nyaman: d.nyaman, berat: d.berat, hemat: !!d.hemat, versi: d.t, gaya: d.gaya,
      ...(d.server && { khusus: "server", live: false, catat: `${d.catat} ${os.catat}`.trim(), tambahan: isi.min ? "" : os.tambahan }), ...isi,
      kunci: `${os.id}-${id}`, desktop: id, andalan: i === 0, levelDistro: os.level, level: Math.max(os.level, d.level), idle: d.idle,
      namaDesktop: isi.namaDesktop || d.t, ketDesktop: isi.ketDesktop || d.k,
      layar: { ...os.layar, ...d.layar, bar: isi.bar || d.bar }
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
  // Tanggalnya milik versi utamanya, bukan versi poin seperti 13.8
  const awal = r.poin && r.poin !== r.versi ? `Versi ${r.poin}. Versi ${r.versi} pertama rilis` : `Versi ${r.versi}, rilis`;
  return `${awal} ${tulisTanggal(r.tanggal)}${r.habis ? ` dan didukung sampai ${tulisTanggal(r.habis)}` : ""}.` +
    (hari < 45 ? " Masih baru banget. Kalau mau paling aman, tunggu beberapa minggu." : "") +
    (os.syaratDari ? ` Syarat minimumnya masih dari versi ${os.syaratDari}, belum dicek ulang.` : "");
}
