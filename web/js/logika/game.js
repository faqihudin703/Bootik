/* Bisa nggaknya sebuah game jalan di satu OS, dan lancar atau nggaknya di mesin ini. */
import { cariDataGame } from "../data/gudang.js";
import { jalurGame } from "../data/jalur-game.js";
import { aman, angka, tulisRam } from "../util.js";
import { memoriGrafis, tulisMemori, vramSyarat } from "./memori-grafis.js";
import { tenagaSyaratCpu, tenagaSyaratGpu } from "./tenaga.js";

/* Bandingkan mesin dengan syarat game. Hasilnya sama di OS mana pun.
   nilai: 0 di bawah minimum, 1 jalan di setelan rendah, 2 lancar, null belum bisa ditebak
   coba : di bawah minimum, tapi yang kurang cuma grafisnya dan masih separuh lebih. Gambar 720p
          pikselnya kurang dari separuh 1080p, jadi biasanya masih bisa dibuka di setelan paling rendah.
   tergantung: cuma tahu kelompok grafisnya, dan yang paling kuat di kelompok itu sebenarnya memenuhi. */
export function nilaiGame(g, j) {
  const kurang = [], saran = g.saran || {}, t = j.tenagaMesin;
  // Sebagian game cuma menulis "DirectX 11" atau nggak menulis apa-apa. "kira" berisi perkiraan penulis: [minimum, disarankan]
  const gpuMin = tenagaSyaratGpu(g.gpu) || g.kira?.[0], gpuSaran = Math.max(tenagaSyaratGpu(saran.gpu) || g.kira?.[1] || 0, gpuMin || 0);
  const cpuMin = tenagaSyaratCpu(g.cpu), cpuSaran = Math.max(tenagaSyaratCpu(saran.cpu) || 0, cpuMin || 0);
  // Angkanya perkiraan, jadi baru dianggap kurang kalau selisihnya jelas
  const batasCpu = t.cpuTebak ? 0.5 : 0.72;
  if (g.ram && j.ram < Math.floor(g.ram)) kurang.push(`RAM ${tulisRam(j.ram)}, mintanya ${angka(g.ram)} GB`);
  if (gpuMin && t.gpu && t.gpu < gpuMin * 0.88) kurang.push("kartu grafis");
  if (cpuMin && t.cpu && t.cpu < cpuMin * batasCpu) kurang.push("prosesor");
  if (g.ssd && j.tipeDisk === "hdd") kurang.push("SSD, sekarang masih HDD");
  // Kalau yang kurang cuma diukur dari perkiraan penulis, jangan mengaku itu syarat resmi
  if (kurang.length) {
    const cumaGpu = kurang.length === 1 && kurang[0] === "kartu grafis", kira = cumaGpu && !tenagaSyaratGpu(g.gpu);
    const m = memoriGrafis(j), butuh = vramSyarat(g.gpu);
    const vram = m && butuh && kurang.includes("kartu grafis") && m.vram + m.pinjam >= butuh
      ? `VRAM-nya cukup (${tulisMemori(m).replace("VRAM ", "")}). Yang kurang kekuatan chip grafisnya, dan itu nggak bertambah walau VRAM dinaikkan.` : "";
    const tergantung = cumaGpu && t.gpuAtas >= gpuMin * 0.88;
    return { nilai: 0, kurang, kira, tergantung, coba: cumaGpu && !kira && !tergantung && t.gpu >= gpuMin * 0.5, vram };
  }
  if (!gpuMin || !t.gpu) return { nilai: null, kurang };
  const adaSaran = saran.gpu || g.kira;
  const lega = adaSaran
    ? j.ram >= Math.min(saran.ram || g.ram || 0, 16) && t.gpu >= gpuSaran * 0.92 && (!cpuSaran || !t.cpu || t.cpu >= cpuSaran * 0.8)
    : t.gpu >= gpuMin * 1.5;
  return { nilai: lega ? 2 : 1, kurang };
}

/* "RAM 12 GB, GTX 1060, disk 60 GB" */
export function tulisSyaratGame(x) {
  return [x.ram && `RAM ${angka(x.ram)} GB`, x.gpu, x.cpu, x.disk && `disk ${angka(x.disk)} GB`, x.ssd && "wajib SSD"].filter(Boolean).map(aman).join(", ");
}

/* Bentuk hasilnya sama dengan cariJalan() di logika/aplikasi.js */
export function cariGame(id, os, j) {
  const g = cariDataGame(id), l = jalurGame(g.lewat);
  const dasar = { game: g, app: { nama: g.nama }, ...nilaiGame(g, j), daftar: [], poin: 0, gagal: false };
  const gagal = alasan => ({ ...dasar, gagal: true, alasan });
  if (j.bit32) return gagal("Butuh prosesor 64-bit.");
  if (os.jenis === "windows") return { ...dasar, asli: true, teks: g.catatWin || "" };
  if (os.jenis === "flex") return gagal("ChromeOS Flex nggak bisa memasang game PC.");
  if (l.gagal) return gagal(g.catat);
  if (l.vk && j.vulkan === "tidak") return gagal("Grafismu belum punya Vulkan 1.3 yang dibutuhkan.");
  if (l.era && j.era < l.era) return gagal("Minta TPM 2.0 dan Secure Boot, yang jarang ada di mesin setua ini.");
  return { ...dasar, dipakai: l, poin: l.poin, teks: [l.teks, g.catat].filter(Boolean).join(" ") };
}
