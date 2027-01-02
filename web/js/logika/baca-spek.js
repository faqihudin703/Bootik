/* Membaca kotak tempel: hasil perintah di data/perintah.js, atau tulisan bebas
   seperti "Ryzen 5 4650U, RAM 16 GB, SSD 512 GB". */
import { GRAFIS } from "../data/grafis.js";
import { LANGKAH_RAM, langkahTerdekat } from "../data/pertanyaan.js";
import { bacaCpu, bacaGpu, rapikan, rapikanNamaCpu, rapikanNamaGpu } from "./baca-nama.js";
import { grafisBawaan } from "./igpu.js";
import { bacaMemori } from "./memori-grafis.js";
import { bacaOS } from "./os-kini.js";

/* Laptop bisa punya dua GPU: ambil satu bawaan dan satu terpisah, masing-masing yang terkuat */
function pilahGpu(daftar) {
  const terkuat = pisah => daftar.filter(g => !!GRAFIS[g.gpu].pisah === pisah).sort((a, b) => (GRAFIS[b.gpu].kelas ?? -1) - (GRAFIS[a.gpu].kelas ?? -1))[0];
  return { bawaan: terkuat(false), pisah: terkuat(true) };
}

/* ---------- Angka ke pilihan form ----------
   Kapasitas yang kebaca selalu sedikit di bawah label tokonya
   (RAM 8 GB kebaca 7,4 dan disk 512 GB kebaca 477). */
const keRam = gb => LANGKAH_RAM.find(n => n >= gb * 0.995) || LANGKAH_RAM.at(-1);
export const keDisk = gb => langkahTerdekat(gb * 1.074);   // GiB ke GB di label toko
const keGB = (n, satuan) => parseFloat(String(n).replace(",", ".")) * (/t/i.test(satuan) ? 1000 : 1);

/* Tipe RAM. Windows melaporkannya sebagai nomor dari standar SMBIOS, Linux sebagai nama. */
const SMBIOS = { 20: "1", 21: "2", 24: "3", 26: "4", 34: "5", 27: "lp", 28: "lp", 29: "lp", 30: "lp", 35: "lp" };
function bacaTipeRam(teks) {
  const nomor = teks.match(/^ramtype\s*:\s*(.*)$/im)?.[1].split(/\s+/).find(n => SMBIOS[n]);
  if (nomor) return SMBIOS[nomor];
  // Kartu grafis juga ada yang memakai DDR3 atau DDR4, misalnya GT 1030 DDR4
  for (const p of teks.split(/[\n,;|+]/)) {
    const m = p.match(/(?:^|[^a-z])(lp)?ddr-?([1-5])/i);
    if (m && !bacaGpu(p)) return m[1] ? "lp" : m[2];
  }
  return /^memory_device_\d+_type=ddr\s*$/im.test(teks) ? "1" : undefined;
}

/* Dari perintah macOS. Mac nggak pernah pakai prosesor AMD, sedangkan VirtualSMC dan FakeSMC
   meniru chip SMC yang di Mac asli memang ada, jadi keduanya tanda Hackintosh. */
function jenisMac(teks) {
  const cpu = teks.match(/^cpu\s*:\s*(.+)$/im)?.[1];
  if (!cpu || !/^os\s*:\s*mac ?os/im.test(teks)) return;
  if (/^apple\b/i.test(cpu)) return "apple";
  return /^smc\s*:/im.test(teks) || /\bamd\b/i.test(cpu) ? "hackintosh" : "intel";
}

/* ---------- Kotak tempel ----------
   Menerima hasil perintah di atas, atau tulisan bebas seperti
   "Ryzen 5 4650U, RAM 16 GB, SSD 512 GB". */
export function bacaSpek(mentah) {
  let teks = rapikan(mentah.slice(0, 20000));
  const mac = jenisMac(teks);
  // Di Hackintosh, nama grafis bawaan AMD sering dipalsukan driver tambahan. Prosesornya yang lebih bisa dipercaya.
  if (mac === "hackintosh" && /^cpu\s*:.*radeon/im.test(teks)) teks = teks.replace(/^\s*gpu\s*:.*(radeon|amd).*$/gim, "");
  const baris = teks.split(/\r?\n/).map(b => b.trim()).filter(Boolean);
  const label = pola => baris.filter(b => pola.test(b)).map(b => b.replace(/^[^:=]*[:=]\s*/, ""));
  const h = mac ? { mac } : {};
  let m;
  if (mac === "apple") return { mac, os: bacaOS("macOS") };   // chip Apple nggak bisa dipasangi yang ada di daftar ini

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
    else if (["hd", "radeong", "uhd7", "vega"].includes(h.gpu) && !b.tebak && b.gpu !== "tanpa") { h.gpu = b.gpu; h.namaGpu = b.nama || h.namaGpu; }
  }

  h.memori = bacaMemori(teks);

  h.tipeRam = bacaTipeRam(teks);

  // RAM. "2x8 GB" dijumlahkan, dan angka di "DDR4" dibuang supaya nggak dikira kapasitas.
  const teksRam = teks.replace(/\b(lp)?ddr-?\d?[lx]?(-\d{3,5})?\b/gi, "ddr").replace(/\b([1-8])\s*x\s*(\d+)\s*gb/gi, (_, a, b) => `${a * b} GB`);
  if ((m = teks.match(/memtotal\s*:\s*(\d+)\s*kb/i))) h.ram = keRam(m[1] / 1048576);
  // fastfetch dan neofetch: "Memory: 5.12 GiB / 13.52 GiB", dxdiag: "Available OS Memory: 6014MB RAM"
  else if ((m = teks.match(/^(?:memory|memori|ram)\s*:\s*[\d.,]+\s*[gm]i?b\s*\/\s*([\d.,]+)\s*([gm])i?b/im) || teks.match(/available os memory\s*:\s*(\d+)\s*(m)b/i)))
    h.ram = keRam(parseFloat(m[1].replace(",", ".")) / (/m/i.test(m[2]) ? 1024 : 1));
  else if ((m = teksRam.match(/\bram\b[^\d\n]{0,14}(\d+(?:[.,]\d+)?)\s*gb/i) || teksRam.match(/(\d+(?:[.,]\d+)?)\s*gb\s*(?:ram|lpddr|ddr|memory|memori)/i))) h.ram = keRam(keGB(m[1], "g"));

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
