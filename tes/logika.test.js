/* Jalankan dengan: npm run tes (butuh Node 22 ke atas, tanpa memasang apa pun) */
import assert from "node:assert/strict";
import test from "node:test";
import { cariDataGame, pasangData } from "../web/js/data/gudang.js";
import statis from "../web/js/data/statis.js";
import { CONTOH } from "../web/js/data/pertanyaan.js";
import { bacaCpu, bacaGpu } from "../web/js/logika/baca-nama.js";
import { bacaSpek } from "../web/js/logika/baca-spek.js";
import { nilaiGame } from "../web/js/logika/game.js";
import { diDesktop } from "../web/js/logika/bentuk.js";
import { grafisBawaan } from "../web/js/logika/igpu.js";
import { kandidatCpu } from "../web/js/logika/kandidat.js";
import { hitung } from "../web/js/logika/skor.js";

const bawaan = nama => { const c = bacaCpu(nama); return grafisBawaan(c.cpu, c.gen, nama); };

test("skor sama dengan jumlah rinciannya", () => {
  for (const [nama, contoh] of Object.entries(CONTOH)) {
    const { lolos } = hitung(contoh);
    assert.ok(lolos.length, `${nama} harus punya rekomendasi`);
    for (const h of lolos) assert.equal(h.rinci.reduce((n, r) => n + r.poin, 0), h.skor, `${nama}, ${h.os.kunci}`);
  }
});

test("cuma yang Wajib yang mencoret OS", () => {
  const dicoret = tingkat => hitung({ ...CONTOH.gaming, game: { valorant: tingkat } }).gugur.some(h => h.os.id === "fedora");
  assert.equal(dicoret(3), true);
  assert.equal(dicoret(2), false);
});

test("grafis bawaan mengikuti tipe prosesor", () => {
  assert.equal(bawaan("Ryzen 5 PRO 4650U").nama, "AMD Radeon Vega 6");
  assert.equal(bawaan("i5-8250U").nama, "Intel UHD Graphics 620");
  assert.equal(bawaan("i5-12400F").gpu, "tanpa");
  assert.equal(bawaan("Ryzen 5 5600X").gpu, "tanpa");
});

test("kotak tempel membaca tulisan bebas", () => {
  const h = bacaSpek("ThinkPad E15, Ryzen 5 4650U, RAM 16 GB, SSD 512 GB");
  assert.deepEqual([h.namaCpu, h.ram, h.tipeDisk, h.disk, h.namaGpu], ["Ryzen 5 4650U", 16, "ssd", 512, "AMD Radeon Vega 6"]);
});

test("chip grafis dan thread mempersempit prosesor", () => {
  const renderer = "ANGLE (AMD, AMD Radeon(TM) Graphics (0x00001636) Direct3D11 vs_5_0 ps_5_0, D3D11)";
  assert.deepEqual(kandidatCpu(renderer, 6), ["Ryzen 5 4500U"]);
  assert.ok(kandidatCpu(renderer, 12, true).includes("Ryzen 5 PRO 4650U"));
});

test("seri dari database dikenali tanpa mengubah kode", () => {
  const d = structuredClone(statis);
  d.prosesor.ryzen.gen.unshift({ v: "11000", t: "Seri 11000", k: "", s: "Ryzen 11000", era: 4, tenaga: 2, avx2: true, vk: "ya", pola: "ryzen # 11###", gpu: "radeong" });
  d.grafis.rtx60 = { grup: "NVIDIA GeForce", merek: "nvidia", t: "RTX 60", k: "", s: "RTX 60", kelas: 3, vk: "ya", pisah: true, pola: "rtx 60##" };
  pasangData(d);
  assert.deepEqual(bacaCpu("AMD Ryzen 5 PRO 11650U with Radeon Graphics"), { cpu: "ryzen", gen: "11000" });
  assert.equal(bacaCpu("Ryzen 5 1600").gen, "1000");
  assert.equal(bacaGpu("NVIDIA GeForce RTX 6060 Laptop GPU").gpu, "rtx60");
  assert.equal(bacaGpu("RTX 5060").gpu, "rtx50");
  pasangData(statis);
});

test("Xeon bekas dikenali, yang khusus server minta dipilih sendiri", () => {
  assert.deepEqual(bacaCpu("Intel(R) Xeon(R) CPU E5-2670 v3 @ 2.30GHz"), { cpu: "xeon", gen: "3" });
  assert.deepEqual(bacaCpu("Intel(R) Xeon(R) CPU E3-1230 V2 @ 3.30GHz"), { cpu: "xeon", gen: "2" });
  assert.equal(bawaan("Xeon E3-1245 v3").nama, "Intel HD Graphics P4600");
  assert.equal(bawaan("Xeon E3-1231 v3").gpu, "tanpa");
  const h = bacaSpek("CPU: AMD EPYC 7551P 32-Core Processor\nRAM: 64 GB");
  assert.deepEqual([h.cpu, h.cpuAsing], [undefined, "AMD EPYC 7551P"]);
});

test("bentuk komputer mengikuti tipe prosesor", () => {
  const pc = nama => diDesktop({ ...bacaCpu(nama), namaCpu: nama });
  for (const n of ["Core i5-12400F", "Core i5-2400", "Core i7-14700K", "Core i7-920", "Ryzen 5 5600X", "Ryzen 7 7800X3D", "Ryzen 5 5600G", "Core Ultra 7 265K", "Pentium G4560", "Core 2 Quad Q8400", "Xeon E5-2670 v3", "FX-6300", "A8-7600", "Athlon 3000G", "Ryzen Threadripper 3970X"]) assert.equal(pc(n), true, n);
  for (const n of ["Core i5-1240P", "Core i5-1135G7", "Core i5-8250U", "Core i7-13700HX", "Core i5-520M", "Core i7-4710HQ", "Core i3-N305", "Ryzen 5 PRO 4650U", "Ryzen 7 5800H", "Ryzen 9 7945HX3D", "Ryzen AI 9 HX 370", "Ryzen 7 250", "Core Ultra 7 155H", "Celeron N4020", "Core 2 Duo T6600", "A8-7410", "Athlon Silver 3050U", "Atom N270"]) assert.equal(pc(n), false, n);
});

test("syarat SSD dan kartu grafis jadul ikut dinilai", () => {
  const mesin = { ram: 8, tipeDisk: "hdd", tenagaMesin: { cpu: 60, gpu: 20 } };
  const lama = { ram: 2, cpu: "Pentium 4 3.0GHz", gpu: "Video card is 128 MB, NVidia 6600 or better, ATI X800 or better", saran: { gpu: "NVidia 7600 or better, ATI X1600 or better" } };
  assert.equal(nilaiGame(lama, mesin).nilai, 2);
  assert.deepEqual(nilaiGame({ ...lama, ssd: true }, mesin).kurang, ["SSD, sekarang masih HDD"]);
  assert.equal(nilaiGame({ ...lama, ssd: true }, { ...mesin, tipeDisk: "ssd" }).nilai, 2);
  // Pemisah | dan kartu tahun 2007 (Batman: Arkham Knight dan Arkham Origins)
  const nilai = (gpu, tenaga) => nilaiGame({ ram: 2, gpu }, { ...mesin, tenagaMesin: { gpu: tenaga } }).nilai;
  assert.equal(nilai("NVIDIA GeForce 8800 GTS / AMD Radeon HD 3850 or better", 3), 0);
  assert.equal(nilai("NVIDIA GeForce GTX 660 (2 GB) | AMD Radeon HD 7870 (2 GB)", 20), 0);
  assert.match(cariDataGame("minecraft").catatSyarat, /RAM 12 GB/);
});
