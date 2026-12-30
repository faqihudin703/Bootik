/* Membaca kotak tempel: hasil perintah di data/perintah.js, atau tulisan bebas
   seperti "Ryzen 5 4650U, RAM 16 GB, SSD 512 GB". */
import { GRAFIS } from "../data/grafis.js";
import { langkahTerdekat } from "../data/pertanyaan.js";
import { bacaCpu, bacaGpu, rapikan, rapikanNamaCpu, rapikanNamaGpu } from "./baca-nama.js";
import { grafisBawaan } from "./igpu.js";
import { bacaOS } from "./os-kini.js";

/* Laptop bisa punya dua GPU: ambil satu bawaan dan satu terpisah, masing-masing yang terkuat */
function pilahGpu(daftar) {
  const terkuat = pisah => daftar.filter(g => !!GRAFIS[g.gpu].pisah === pisah).sort((a, b) => (GRAFIS[b.gpu].kelas ?? -1) - (GRAFIS[a.gpu].kelas ?? -1))[0];
  return { bawaan: terkuat(false), pisah: terkuat(true) };
}

/* ---------- Angka ke pilihan form ----------
   Kapasitas yang kebaca selalu sedikit di bawah label tokonya
   (RAM 8 GB kebaca 7,4 dan disk 512 GB kebaca 477). */
const keRam = gb => gb >= 27 ? 32 : gb >= 13.5 ? 16 : gb >= 10.5 ? 12 : gb >= 6.6 ? 8 : gb >= 4.9 ? 6 : gb >= 3.3 ? 4 : gb >= 1.5 ? 2 : 1;
export const keDisk = gb => langkahTerdekat(gb * 1.074);   // GiB ke GB di label toko
const keGB = (n, satuan) => parseFloat(String(n).replace(",", ".")) * (/t/i.test(satuan) ? 1000 : 1);

/* ---------- Kotak tempel ----------
   Menerima hasil perintah di atas, atau tulisan bebas seperti
   "Ryzen 5 4650U, RAM 16 GB, SSD 512 GB". */
export function bacaSpek(mentah) {
  const teks = rapikan(mentah.slice(0, 20000)), baris = teks.split(/\r?\n/).map(b => b.trim()).filter(Boolean);
  const label = pola => baris.filter(b => pola.test(b)).map(b => b.replace(/^[^:=]*[:=]\s*/, ""));
  const h = {};
  let m;

  // Kartu grafis
  const barisGpu = baris.filter(b => /^gpu\s*:|vga compatible|3d controller|display controller/i.test(b));
  const potong = barisGpu.length ? barisGpu : teks.split(/[\n,;|+]/);
  const { bawaan: gpu, pisah } = pilahGpu(potong.map(p => { const g = bacaGpu(p); return g && { ...g, nama: rapikanNamaGpu(p) }; }).filter(Boolean));

  // Prosesor
  const barisCpu = label(/^(cpu|processor|prosesor|model name)\s*:/i);
  const sumber = barisCpu.length ? barisCpu : baris.filter(b => !barisGpu.includes(b));
  for (const s of sumber) if ((m = bacaCpu(s))) { h.cpu = m.cpu; h.gen = m.gen; h.namaCpu = rapikanNamaCpu(s); break; }
  if (!h.cpu) {   // ada namanya tapi nggak dikenal, misalnya EPYC
    const asing = barisCpu[0] || teks.match(/\b(?:(?:intel|amd) )?(?:xeon|epyc|opteron)\b[^,;|\n]*/i)?.[0];
    if (asing) h.cpuAsing = rapikanNamaCpu(asing).replace(/ \d+-core$/i, "");
  }
  const lebar = teks.match(/^arch\s*:\s*(\d+)/im);
  if (h.cpu === "lawas" && h.gen === "32" && (lebar ? lebar[1] === "64" : /^lm$/m.test(teks))) h.gen = "64";
  if (gpu) { h.gpu = gpu.gpu; h.namaGpu = barisGpu.length ? gpu.nama : ""; }
  if (pisah) { h.gpu2 = pisah.gpu; h.namaGpu2 = barisGpu.length ? pisah.nama : ""; }
  if (!h.cpu && gpu && gpu.cpu && gpu.gen) { h.cpu = gpu.cpu; h.gen = gpu.gen; h.tebakCpu = true; }

  // Nama grafis bawaan sering umum ("Intel Graphics", "Radeon Graphics"), jadi prosesornya yang menentukan
  if (h.cpu && !h.tebakCpu) {
    const b = grafisBawaan(h.cpu, h.gen, h.namaCpu);
    if (!h.gpu && b.gpu !== "tahu") { h.gpu = b.gpu; h.namaGpu = b.nama; h.gpuOtomatis = true; }
    else if (["hd", "radeong", "uhd7"].includes(h.gpu) && !b.tebak && b.gpu !== "tanpa") { h.gpu = b.gpu; h.namaGpu = b.nama || h.namaGpu; }
  }

  // RAM
  if ((m = teks.match(/memtotal\s*:\s*(\d+)\s*kb/i))) h.ram = keRam(m[1] / 1048576);
  else if ((m = teks.match(/\bram\b[^\d\n]{0,14}(\d+(?:[.,]\d+)?)\s*gb/i) || teks.match(/(\d+(?:[.,]\d+)?)\s*gb\s*(?:ram|lpddr|ddr|memory|memori)/i))) h.ram = keRam(keGB(m[1], "g"));

  // Disk: utamakan SSD, lalu yang paling besar
  const disk = [];
  for (const b of baris) {
    if ((m = b.match(/^disk (\d+) ([01]) ([01]) (\S+)$/i))) {
      if (m[3] === "0" && !/^(zram|loop|sr|ram)|boot/.test(m[4])) disk.push({ tipe: m[2] === "1" ? "hdd" : "ssd", gb: m[1] / 1073741824 });
    } else if ((m = b.match(/^disk\s*:\s*(.*?)(\d+)\s*gb$/i))) {
      disk.push({ tipe: /ssd|nvme/i.test(m[1]) ? "ssd" : /hdd/i.test(m[1]) ? "hdd" : null, gb: +m[2] });
    }
  }
  if (!disk.length) {
    const jenis = "(ssd|nvme|emmc|hdd|harddisk)";
    for (const x of teks.matchAll(new RegExp(`(\\d+(?:[.,]\\d+)?)\\s*(gb|tb)\\s*(?:(?!ram)[a-z.]+\\s){0,2}?${jenis}|${jenis}[^\\d\\n,]{0,14}(\\d+(?:[.,]\\d+)?)\\s*(gb|tb)`, "gi")))
      disk.push({ tipe: /hdd|hard/i.test(x[3] || x[4]) ? "hdd" : "ssd", gb: keGB(x[1] || x[5], x[2] || x[6]) });
  }
  const layak = disk.filter(x => x.gb >= 7);
  const d = layak.sort((a, b) => (b.tipe === "ssd") - (a.tipe === "ssd") || b.gb - a.gb)[0];
  if (d) { h.disk = keDisk(d.gb); if (d.tipe) h.tipeDisk = d.tipe; h.jumlahDisk = layak.length; }

  // Sistem operasi
  const barisOS = label(/^(os|pretty_name)\s*[:=]/i)[0] || baris.find(b => /windows (7|8|10|11)/i.test(b))?.match(/windows \d+(\.\d)?( \w+)?/i)?.[0];
  if (barisOS) h.os = bacaOS(barisOS);
  return h;
}
