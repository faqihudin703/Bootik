/* Mengubah pilihan pengguna jadi sifat perangkat, dan menjaga prosesor serta grafisnya cocok. */
import { KEBIASAAN, cariDataGame } from "../data/gudang.js";
import { GRAFIS } from "../data/grafis.js";
import { PROSESOR, genDari } from "../data/prosesor.js";
import { aman } from "../util.js";
import { grafisBawaan } from "./igpu.js";
import { memoriGrafis } from "./memori-grafis.js";
import { pemilikGrafis } from "./pola.js";
import { tenagaMesin } from "./tenaga.js";

/* Ubah pilihan pengguna jadi sifat perangkat yang dipakai rumus skor.
   Kalau ada dua grafis, kemampuannya diambil dari yang lebih kuat, sedangkan
   urusan driver ikut kartu terpisahnya. */
export function lengkapi(j) {
  const c = genDari(j), dua = [j.gpu, j.gpu2].filter(Boolean).map(id => GRAFIS[id]), g = dua.at(-1);
  const vk = x => x.vk === "ikut" ? c.vk : x.vk;
  const kelas = x => x.vk === "ikut" && x.kelas !== null && vk(x) === "tidak" ? 0 : x.kelas;
  const URUT = ["tidak", "mungkin", "ya"], ada = dua.filter(x => x !== GRAFIS.tanpa || dua.length === 1);
  const vulkan = URUT[Math.max(...ada.map(x => URUT.indexOf(vk(x))))];
  const semuaKelas = ada.map(kelas).filter(k => k !== null);
  // Slider 0 berarti nggak dipakai. Sisanya diurutkan dari yang paling penting.
  const dipakai = peta => Object.keys(peta).filter(k => peta[k] > 0).sort((a, b) => peta[b] - peta[a]);
  return {
    ...j, bobot: j.guna, penting: j.wajib, pentingGame: j.game,
    guna: dipakai(j.guna), wajib: dipakai(j.wajib), game: dipakai(j.game).filter(cariDataGame),
    sifat: [...new Set(dipakai(j.guna).flatMap(id => KEBIASAAN.find(k => k.id === id)?.campuran || [id]))],   // kebiasaan dasarnya
    era: c.era, tenaga: c.tenaga, avx2: c.avx2, sebutCpu: j.namaCpu ? aman(j.namaCpu) : c.s,
    bit32: !!c.bit32 || (j.cpu === "tahu" && c.era === 1 && !!j.saklar32),
    baru: !!(c.baru || dua.some(x => x.baru)), vulkan, kelas: semuaKelas.length ? Math.max(...semuaKelas) : null,
    tenagaMesin: tenagaMesin(j), merekGpu: g.merek, gpuPisah: !!g.pisah, driverLama: !!g.driverLama
  };
}

/* Isian spek yang bisa belum diketahui. "asli" datang dari pengguna atau perangkatnya, "belum" nggak kebaca.
   Yang belum diketahui nilainya dianggap yang umum, supaya hasil sementaranya nggak aneh. */
export const ISIAN = ["cpu", "gpu", "ram", "disk"];
const ANGGAPAN = { cpu: { cpu: "tahu", gen: "3", namaCpu: "" }, gpu: { gpu: "tahu", namaGpu: "", gpu2: "", namaGpu2: "", memori: null }, ram: { tipeRam: "tahu" }, disk: { tipeDisk: "ssd", disk: 256 } };

export function sudahDiisi(j, ...isian) {
  const baru = isian.filter(Boolean);
  j.asli = [...new Set([...j.asli, ...baru])];
  j.belum = j.belum.filter(x => !baru.includes(x));
}
/* Dipanggil sesudah membaca perangkat atau tempelan, dengan daftar yang berhasil kebaca */
export function catatBacaan(j, kebaca) {
  sudahDiisi(j, ...kebaca);
  for (const f of ISIAN) if (!j.asli.includes(f) && !j.belum.includes(f)) { j.belum.push(f); Object.assign(j, ANGGAPAN[f]); }
}

/* Isi grafis bawaan dari prosesornya. Hasilnya kalimat buat pengguna. */
export function isiBawaan(j) {
  const b = grafisBawaan(j.cpu, j.gen, j.namaCpu), sebut = j.namaCpu || genDari(j).s;
  j.gpu = b.gpu; j.namaGpu = b.nama;
  if (b.gpu === "tahu") return "";
  if (b.gpu === "tanpa") return j.gpu2 ? `${sebut} ${b.tebak ? "umumnya " : ""}nggak punya grafis bawaan, jadi yang dipakai kartu grafis tambahannya.`
    : `${sebut} ${b.tebak ? "umumnya " : ""}nggak punya grafis bawaan. Isi kartu grafis tambahannya.`;
  return b.tebak ? `Grafis bawaannya kuisi ${GRAFIS[b.gpu].s}, perkiraan dari serinya. Cari tipe persisnya di laci prosesor supaya pasti.`
    : `Grafis bawaannya kuisi otomatis: ${b.nama || GRAFIS[b.gpu].s}.`;
}

/* Peringatan kalau kombinasinya janggal, atau penjelasan kalau grafisnya dua */
export function cekKombinasi(j) {
  const cpu = PROSESOR[j.cpu].merek, g = GRAFIS[j.gpu], n = +j.gen;
  if (j.gpu === "tanpa" && !j.gpu2) return "Tanpa grafis bawaan, layarnya butuh kartu grafis tambahan. Isi tipenya.";
  if (g.merek && cpu && cpu !== g.merek)
    return g.merek === "intel" ? "Grafis bawaan Intel cuma ada di prosesor Intel. Cek lagi salah satunya."
                               : "Radeon bawaan cuma ada di prosesor AMD. Kalau ini kartu terpisah, isi di kartu grafis kedua.";
  if (j.cpu === "core" && g.core && n && !j.namaGpu && (n < g.core[0] || n > g.core[1]))
    return `${g.t} biasanya ada di Core gen ${g.core[0]} sampai ${g.core[1]}. Cek lagi salah satunya.`;
  if (j.gpu2 && g.merek) return "Di komputer dengan dua grafis, Linux biasanya memakai yang bawaan supaya irit baterai. Buat game, pilih opsi kartu grafis terpisah dari menu klik kanan aplikasinya.";
  const m = memoriGrafis(j);
  if (m && m.vram >= 1.9 && m.pinjam && j.ram <= 6) return `Grafisnya mengunci ${Math.round(m.vram)} GB RAM. Kalau di BIOS ada opsi UMA Frame Buffer, turunkan ke 512 MB supaya RAM yang bisa dipakai bertambah. Game tetap bisa meminjam dari RAM.`;
  return "";
}

/* Pengguna mengganti grafis bawaan jadi beda merek: prosesornya ikut disesuaikan */
export function selaraskan(j) {
  const g = GRAFIS[j.gpu], cpu = PROSESOR[j.cpu].merek;
  if (!g.merek || !cpu || cpu === g.merek) return "";
  j.namaCpu = "";
  if (g.pola) {   // grafis tambahan
    const pemilik = pemilikGrafis(j.gpu);
    [j.cpu, j.gen] = pemilik ? [pemilik.cpu, pemilik.gen] : g.merek === "amd" ? ["ryzen", "9000"] : ["ultra", "3"];
    return `${g.t} cuma ada di prosesor ${g.merek === "amd" ? "AMD" : "Intel"}, jadi prosesor kuganti ke ${genDari(j).s}. Cek lagi serinya.`;
  }
  if (g.merek === "amd") {
    [j.cpu, j.gen] = { apu: ["amdlain", "apu"], vega: ["ryzen", "3000"], radeong: ["ryzen", "5000"], m600: ["ryzen", "6000"], m700: ["ryzen", "8000"], m800: ["ryzen", "ai300"], m8000s: ["ryzen", "aimax"] }[j.gpu];
    return `Radeon bawaan berarti prosesornya AMD, jadi prosesor kuganti ke ${genDari(j).s}. Cek lagi serinya. Kalau prosesormu Intel, isi Radeon-nya di kartu grafis kedua.`;
  }
  [j.cpu, j.gen] = { uhdc: ["celeron", "baru"], hdc: ["celeron", "tengah"], gma: ["lawas", "64"], arcb: ["ultra", "1"] }[j.gpu] || ["core", String(g.core ? g.core[0] : 6)];
  return `${g.t} cuma ada di prosesor Intel, jadi prosesor kuganti ke ${genDari(j).s}. Cek lagi generasinya.`;
}
