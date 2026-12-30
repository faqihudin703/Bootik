/* Mencari jalan keluar terbaik untuk satu aplikasi di satu OS. Datanya di data/aplikasi.js. */
import { APLIKASI } from "../data/aplikasi.js";

/* Kenapa sebuah jalur nggak bisa dipakai di mesin ini? Kosong = bisa. */
function halangan(p, os, j) {
  if (p.gagal) return p.gagal;
  if (os.jenis === "flex" && p.flex) return p.flex;
  if (os.jenis === "flex" && p.cara !== "web") return "ChromeOS Flex cuma bisa lewat browser.";
  if (j.bit32 && !p.bit32) return "Nggak jalan di prosesor 32-bit.";
  if (j.ram < p.ram) return `Baru nyaman di komputer RAM ${p.ram} GB, punyamu ${j.ram} GB.`;
  if (p.era && j.era < p.era) return "Prosesornya terlalu tua.";
  if (p.disk && j.disk < p.disk) return `Butuh disk ${p.disk} GB ke atas.`;
  if (p.vk && j.vulkan === "tidak") return "Grafismu belum mendukung Vulkan yang dibutuhkan.";
  if (p.gpu && !j.gpuPisah) return "Butuh kartu grafis terpisah.";
  return "";
}

/* Jalur mana yang boleh dipakai sesuai sikap pengguna */
const SIKAP = {
  ganti: p => p.cara === "asli" || p.cara === "ganti" || p.cara === "web",
  wine:  p => p.cara === "asli" || p.cara === "wine" || p.cara === "vm",
  asli:  p => p.cara === "asli" || !!p.asli
};

/* Cari jalan keluar terbaik satu aplikasi di satu OS.
   Hasil: { app, asli, dipakai, poin, ringkas, daftar, gagal } */
export function cariJalan(id, os, j) {
  const app = APLIKASI[id];
  if (os.jenis === "windows") {
    if (j.bit32 && app.asli.no32) return { app, asli: true, berat: true, gagal: true, poin: 0, daftar: [],
      ringkas: `${app.nama} nggak jalan di Windows 32-bit.` };
    const kurang = j.ram < app.asli.ram, tua = j.era < app.asli.era || (app.asli.avx2 && j.avx2 === false);
    let poin = 0, ringkas = `${app.nama} jalan langsung.`;
    if (kurang) { poin = -16; ringkas = `${app.nama} versi baru bakal berat: butuh RAM ${app.asli.ram} GB, punyamu ${j.ram} GB.`; }
    else if (tua) { poin = -8; ringkas = `${app.nama} versi baru belum tentu mau jalan di prosesor setua ini.`; }
    return { app, asli: true, poin, ringkas, berat: kurang || tua, daftar: [], gagal: false };
  }
  const daftar = app.jalur.filter(p => !p.hanya || p.hanya(j)).map(p => {
    const alasan = halangan(p, os, j);
    const ribet = p.level && j.level < p.level;
    return { ...p, teks: typeof p.teks === "function" ? p.teks(j) : p.teks, alasan, ribet, nilai: (p.poin || 0) - (ribet ? 6 : 0) };
  });
  const bisa = daftar.filter(p => !p.alasan && !p.info && SIKAP[j.sikap](p)).sort((a, b) => b.nilai - a.nilai);
  if (!bisa.length) return { app, daftar, gagal: true, poin: 0, ringkas:
    j.bit32 && !app.jalur.some(p => p.bit32 && !p.info) ? `${app.nama} nggak jalan di prosesor 32-bit.` :
    os.jenis === "flex" && daftar[0].alasan === app.jalur[0].flex ? app.jalur[0].flex : {
    ganti: `${app.nama} belum ada penggantinya yang kuat di spek ini.`,
    wine: `${app.nama} nggak bisa diandalkan lewat Wine di spek ini.`,
    asli: `${app.nama} versi terbaru nggak bisa jalan langsung di sini.`
  }[j.sikap] };
  const d = bisa[0];
  const lewat = d.cara === "wine" ? `${d.nama} lewat Wine` : d.nama;
  return { app, daftar, dipakai: d, poin: d.nilai, gagal: false, ringkas: d.cara === "asli" ? `${app.nama} punya versi Linux resmi.` : `${app.nama}: bisa pakai ${lewat}.` };
}
