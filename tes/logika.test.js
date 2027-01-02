import { catatBacaan, sudahDiisi } from "../web/js/logika/perangkat.js";
/* Jalankan dengan: npm run tes (butuh Node 22 ke atas, tanpa memasang apa pun) */
import assert from "node:assert/strict";
import test from "node:test";
import { cariDataGame, pasangData } from "../web/js/data/gudang.js";
import statis from "../web/js/data/statis.js";
import { APLIKASI, ringkasAplikasi } from "../web/js/data/aplikasi.js";
import { CONTOH, PILIHAN } from "../web/js/data/pertanyaan.js";
import { bacaCpu, bacaGpu, rapikanNamaGpu } from "../web/js/logika/baca-nama.js";
import { bacaSpek } from "../web/js/logika/baca-spek.js";
import { nilaiGame } from "../web/js/logika/game.js";
import { diDesktop } from "../web/js/logika/bentuk.js";
import { grafisBawaan } from "../web/js/logika/igpu.js";
import { kandidatCpu } from "../web/js/logika/kandidat.js";
import { infoRam, ramBisaJadi } from "../web/js/logika/memori-ram.js";
import { rakitEdisi, tulisRilis } from "../web/js/logika/edisi.js";
import { memoriGrafis, tulisMemori, vramSyarat } from "../web/js/logika/memori-grafis.js";
import { tenagaMesin } from "../web/js/logika/tenaga.js";
import { kontrasPutih, wallpaper } from "../web/js/logika/warna.js";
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

test("VRAM grafis bawaan dibaca, tapi yang dinilai kekuatan chipnya", () => {
  const h = bacaSpek("model name\t: AMD Ryzen 5 PRO 4650U with Radeon Graphics\nMemTotal:       14000000 kB\n/sys/class/drm/card1/device/mem_info_vram_total:2147483648\n/sys/class/drm/card1/device/mem_info_gtt_total:7167000576");
  assert.equal(tulisMemori(h.memori), "VRAM 2 GB, bisa pinjam 6,7 GB dari RAM");
  assert.equal(h.namaGpu, "AMD Radeon Vega 6");
  const j = { ...h, gpu2: "", tipeDisk: "ssd", memori: { ...h.memori, gpu: h.gpu, cpu: h.namaCpu }, tenagaMesin: { cpu: 80, gpu: 17 } };
  const batman = { ram: 6, cpu: "Intel Core i5-750", gpu: "NVIDIA GeForce GTX 660 (2 GB Memory Minimum) | AMD Radeon HD 7870 (2 GB Memory Minimum)" };
  assert.equal(vramSyarat(batman.gpu), 2);
  const n = nilaiGame(batman, j);
  assert.deepEqual([n.nilai, n.coba, /VRAM-nya cukup/.test(n.vram)], [0, true, true]);
  assert.equal(nilaiGame({ ...batman, gpu: "NVIDIA GTX 1060 6GB" }, j).coba, false);   // selisihnya terlalu jauh
  assert.equal(memoriGrafis({ ...j, namaCpu: "Intel Core i5-8250U" }), null);          // ganti prosesor, catatannya nggak dipakai
  assert.equal(bacaSpek("CPU: AMD Ryzen 5 PRO 4650U\nMemory: 5.12 GiB / 13.52 GiB (38%)").ram, 16);
  assert.equal(tulisMemori(bacaSpek("Dedicated GPU memory 0.4/0.5 GB\nShared GPU memory 0.3/6.9 GB").memori), "VRAM 512 MB, bisa pinjam 6,9 GB dari RAM");
  assert.equal(bacaSpek("Ryzen 5 4650U, RAM 16 GB, SSD 512 GB").memori, null);
});

test("grafis bawaan dinilai dari chipnya, bukan cuma namanya", () => {
  const kuat = nama => { const c = bacaCpu(nama), b = grafisBawaan(c.cpu, c.gen, nama); return tenagaMesin({ cpu: c.cpu, gen: c.gen, namaCpu: nama, gpu: b.gpu, namaGpu: b.nama, gpu2: "" }).gpu; };
  assert.ok(kuat("AMD Ryzen 7 5700G") > kuat("AMD Ryzen 5 3500U"));                 // sama-sama Vega 8
  assert.ok(kuat("Intel Core Ultra 9 285K") > kuat("Intel Core i9-14900K") * 1.8);
  assert.ok(kuat("AMD Ryzen 9 7950X") < kuat("AMD Ryzen 5 PRO 4650U"));             // desktop cuma dua unit
  assert.ok(kuat("Intel Core i7-10750H") < kuat("Intel Core i7-11800H"));           // sama-sama "UHD Graphics"
  assert.ok(kuat("AMD Ryzen AI Max+ 395") > kuat("AMD Ryzen AI 9 HX 370") * 2);
  // Cuma tahu serinya: jangan langsung dibilang nggak kuat
  const seri = { cpu: "ryzen", gen: "8000", namaCpu: "", gpu: "m700", namaGpu: "", gpu2: "", ram: 16, tipeDisk: "ssd" };
  const n = nilaiGame({ ram: 8, gpu: "NVIDIA GTX 1050 Ti" }, { ...seri, tenagaMesin: tenagaMesin(seri) });
  assert.deepEqual([n.nilai, n.tergantung, n.coba], [0, true, false]);
});

test("skor dan aplikasi mengikuti data dari server", () => {
  const cpu = { cpu: "ryzen", gen: "5000", namaCpu: "AMD Ryzen 5 5600X", gpu: "tanpa", namaGpu: "", gpu2: "" };
  assert.ok(tenagaMesin(cpu).cpu > 100);
  const nilai = () => tenagaMesin({ ...cpu, gpu2: "rtx40", namaGpu2: "NVIDIA GeForce RTX 4060" }).gpu, awal = nilai();
  try {
    pasangData({ ...statis, skor: { ...statis.skor, nvidia: { ...statis.skor.nvidia, 4060: awal + 7 } }, aplikasi: [...statis.aplikasi, { ...statis.aplikasi[0], id: "musik", pilihan: "FL Studio" }] });
    assert.equal(nilai(), awal + 7);
    assert.equal(PILIHAN.wajib.opsi.at(-1).t, "FL Studio");
    assert.equal(ringkasAplikasi(APLIKASI.office), "Pengganti: LibreOffice, ONLYOFFICE");
    assert.equal(ringkasAplikasi(APLIKASI.steam), "Ada versi Linux");
    pasangData({ ...statis, skor: undefined, aplikasi: undefined });   // backend versi lama
    assert.equal(nilai(), awal);
  } finally { pasangData(statis); }
});

test("teks putih terbaca di wallpaper semua OS", () => {
  const layar = [...statis.os.map(o => o.layar), ...Object.values(statis.edisi).flatMap(e => Object.values(e).map(x => x.layar)), ...Object.values(statis.desktop).map(d => d.layar)].filter(Boolean);
  assert.ok(layar.length >= statis.os.length);
  for (const L of layar) for (const warna of wallpaper({ bg: "#ffffff", ...L })) {
    const kaca = warna.map(x => x * 0.87 + 255 * 0.13);   // lapisan kaca di css/efek.css
    assert.ok(kontrasPutih(kaca) >= 4.5, `${JSON.stringify(L)} ${kontrasPutih(kaca)}`);
  }
});

test("kapasitas dan tipe RAM dari kotak tempel", () => {
  const ram = teks => { const h = bacaSpek(teks); return [h.ram, h.tipeRam]; };
  assert.deepEqual(ram("Ryzen 5 4650U, RAM DDR4 16GB, SSD 512 GB"), [16, "4"]);
  assert.deepEqual(ram("i7-14700K, 2x48GB DDR5-6000"), [96, "5"]);
  assert.deepEqual(ram("RAM 256 GB"), [256, undefined]);
  assert.deepEqual(ram("i3-8100, GT 1030 DDR4, RAM 8 GB DDR3"), [8, "3"]);
  assert.deepEqual(ram("i3-8100, GT 1030 DDR4, RAM 8 GB"), [8, undefined]);
  assert.deepEqual(ram("Ryzen 7 6800U, 16 GB LPDDR5X"), [16, "lp"]);
  assert.deepEqual(ram("RAM: 127.7 GB\nRAMTYPE: 34 0"), [128, "5"]);
  assert.deepEqual(ram("RAM: 7.9 GB\nRAMTYPE:  24"), [8, "3"]);
  assert.deepEqual(ram("RAM: 7.9 GB\nRAMTYPE:  "), [8, undefined]);
  assert.deepEqual(ram("MemTotal:       24000000 kB\nMEMORY_DEVICE_0_TYPE=Unknown\nMEMORY_DEVICE_1_TYPE=DDR4"), [24, "4"]);
  assert.deepEqual(ram("MemTotal:       498000 kB\nMEMORY_DEVICE_0_TYPE=DDR"), [0.5, "1"]);
});

test("tipe RAM dicocokkan dengan prosesor", () => {
  const j = { cpu: "ryzen", gen: "4000", namaCpu: "Ryzen 5 4650U", gpu: "vega", gpu2: "", ram: 16, tipeRam: "tahu" };
  assert.match(infoRam(j), /RAM-mu DDR4/);
  assert.match(infoRam({ ...j, tipeRam: "2" }), /biasanya pakai DDR4, bukan DDR2/);
  assert.equal(infoRam({ ...j, tipeRam: "4" }), "");
  assert.match(infoRam({ ...j, ram: 256 }), /paling banyak 128 GB/);
  assert.match(infoRam({ ...j, gen: "7000", namaCpu: "Ryzen 5 7530U" }), /RAM-mu DDR4/);
  assert.equal(ramBisaJadi({ ...j, tipeRam: "lp" }, 16), false);
  const i5 = tipeRam => tenagaMesin({ cpu: "core", gen: "13", namaCpu: "i5-1335U", gpu: "irisxe", namaGpu: "", gpu2: "", tipeRam }).gpu;
  assert.ok(i5("4") < i5("5"));
  assert.equal(i5("tahu"), i5("5"));
});

test("desktop berat nggak disarankan di RAM kecil", () => {
  for (const ram of [0.5, 1]) for (const contoh of Object.values(CONTOH)) {
    const os = hitung({ ...contoh, ram }).lolos[0].os;
    assert.ok(!os.desktop || os.berat <= 1, `${ram} GB, ${os.kunci}`);
  }
});

test("edisi tanpa desktop cuma ditawarkan buat server", () => {
  const isi = { ...CONTOH.kuliah, wajib: {}, game: {}, ram: 8 };
  const debian = ubah => { const h = hitung({ ...isi, ...ubah }).lolos.find(x => x.os.id === "debian"); return { juara: h.os.desktop, ada: [...h.edisi, ...h.edisiGugur].map(e => e.os.desktop) }; };
  assert.equal(debian({ guna: { server: 3 }, level: 2 }).juara, "tanpa");
  assert.notEqual(debian({ guna: { server: 3 }, level: 1 }).juara, "tanpa");           // pemula
  assert.notEqual(debian({ guna: { server: 3, web: 3 }, level: 2 }).juara, "tanpa");    // dipakai harian juga
  assert.notEqual(debian({ guna: { server: 3 }, level: 2, wajib: { office: 3 } }).juara, "tanpa");
  assert.ok(!debian({ guna: { web: 3 }, level: 2 }).ada.includes("tanpa"));
});

test("kebiasaan tambahan dinilai dari campurannya", () => {
  const asal = structuredClone(statis);
  pasangData({ ...asal, kebiasaan: [...asal.kebiasaan, { id: "vm", nama: "Mesin virtual", ket: "", grup: "Teknis", campuran: ["koding", "server"], geser: { arch: 2 } }] });
  const isi = { ...CONTOH.kuliah, wajib: {}, game: {}, level: 2 }, os = (guna, id) => { const h = hitung({ ...isi, guna }); return [...h.lolos, ...h.gugur].find(x => x.os.id === id).os; };
  const d = os({ vm: 3 }, "debian");
  assert.equal(d.guna.vm, (d.guna.koding + d.guna.server) / 2);
  const a = os({ vm: 3 }, "arch");
  assert.equal(a.guna.vm, (a.guna.koding + a.guna.server) / 2 + 2);
  assert.ok(hitung({ ...isi, guna: { vm: 3 } }).lolos.some(x => x.os.id === "ubuntuserver"));   // ada unsur server
  pasangData(asal);
});

test("catatan khas distro dan tanggal rilisnya nggak hilang", () => {
  const asal = structuredClone(statis), debian = asal.os.find(o => o.id === "debian");
  debian.rilis.poin = "13.8";
  const alpine = { ...debian, id: "alpine", nama: "Alpine", catat: "Pakai musl.", tambahan: "yang disarankan RAM 512 MB", ditambah: true };
  pasangData({ ...asal, os: [...asal.os, alpine], edisi: { ...asal.edisi, alpine: { tanpa: {} } } });
  const e = rakitEdisi(alpine)[0];
  assert.match(e.catat, /terminal.*Pakai musl/);
  assert.equal(e.tambahan, "yang disarankan RAM 512 MB");
  assert.match(tulisRilis(debian, new Date("2026-12-31")), /^Versi 13\.8\. Versi 13 pertama rilis 9 Agustus 2025 dan didukung/);
  pasangData(statis);
});

test("catatan dan angka dari database langsung dipakai", () => {
  const asal = structuredClone(statis), isi = { ...CONTOH.kuliah, wajib: {}, game: { zzz: 2 }, guna: { web: 3 }, level: 3 };
  asal.setelan["lewat:dwproton"].teks = "Keterangan uji.";
  asal.setelan.ramdesktop.berat = 12;
  asal.os.find(o => o.id === "arch").khas = [{ jika: "avx2", teks: "{prosesor} kurang pas.", poin: -9, label: "Uji" }];
  pasangData(asal);
  const h = hitung(isi), semua = [...h.lolos, ...h.gugur], cari = id => semua.find(x => x.os.id === id);
  assert.match(cari("mint").main[0].teks, /Keterangan uji/);
  assert.ok(!["kde", "gnome"].includes(cari("ubuntu").os.desktop));   // 8 GB sekarang di bawah batas desktop berat
  const tua = hitung({ ...isi, cpu: "core", gen: "2", namaCpu: "i5-2520M", gpu: "hd4" }), arch = [...tua.lolos, ...tua.gugur].find(x => x.os.id === "arch");
  assert.ok(arch.rinci.some(r => r.label === "Uji" && r.poin === -9) && arch.minus.includes("i5-2520M kurang pas."));
  pasangData(statis);
});

test("kotak tempel membedakan Hackintosh dan Mac asli", () => {
  const h = bacaSpek("CPU: AMD Ryzen 5 PRO 4650U with Radeon Graphics\nARCH: 64\nRAM: 14.0 GB\n          Type: DDR4\nGPU: AMD Radeon RX Vega 64\nDISK: SSD 238 GB\nOS: macOS 26.1\nSMC: VirtualSMC");
  assert.deepEqual([h.mac, h.cpu, h.gen, h.gpu, h.gpu2, h.ram, h.tipeRam, h.disk, h.os.jenis], ["hackintosh", "ryzen", "4000", "radeong", undefined, 16, "4", 256, "mac"]);
  assert.equal(bacaSpek("CPU: Intel(R) Core(TM) i5-8250U CPU @ 1.60GHz\nRAM: 8.0 GB\nOS: macOS 15.1\nSMC: FakeSMC").mac, "hackintosh");
  assert.equal(bacaSpek("CPU: Intel(R) Core(TM) i5-8259U CPU @ 2.30GHz\nRAM: 8.0 GB\nOS: macOS 15.1").mac, "intel");
  const apple = bacaSpek("CPU: Apple M2\nRAM: 8.0 GB\nOS: macOS 26.1");
  assert.deepEqual([apple.mac, apple.cpu, apple.ram], ["apple", undefined, undefined]);
  assert.equal(bacaSpek("CPU: AMD Ryzen 5 4650U\nOS: Microsoft Windows 10 Pro").mac, undefined);
});

test("hasil perintah macOS dari Hackintosh sungguhan", () => {
  const h = bacaSpek("CPU: AMD Ryzen 5 PRO 4650U with Radeon Graphics\nARCH: 64\nRAM: 16.0 GB\n          Type: DDR4\nGPU: AMD Radeon Pro Graphics\nDISK: SSD 238 GB\nDISK: SSD 238 GB\nOS: macOS 26.7.5\nSMC: VirtualSMC");
  assert.deepEqual([h.mac, h.namaCpu, h.gpu, h.namaGpu, h.ram, h.tipeRam, h.disk, h.jumlahDisk], ["hackintosh", "AMD Ryzen 5 PRO 4650U", "radeong", "AMD Radeon Vega 6", 16, "4", 256, 2]);
});

test("nama grafis dari Chrome di macOS dirapikan", () => {
  assert.equal(rapikanNamaGpu("ANGLE (AMD, ANGLE Metal Renderer: AMD Radeon Pro 560X, Unspecified Version)"), "AMD Radeon Pro 560X");
  assert.equal(rapikanNamaGpu("ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 (0x00002487) Direct3D11 vs_5_0 ps_5_0, D3D11)"), "NVIDIA GeForce RTX 3060");
});

test("yang nggak kebaca ditandai belum diketahui, isian sendiri nggak ditimpa", () => {
  const j = structuredClone(CONTOH.lama);
  catatBacaan(j, ["ram", false]);
  assert.deepEqual([j.belum, j.cpu, j.gpu, j.tipeDisk, j.disk], [["cpu", "gpu", "disk"], "tahu", "tahu", "ssd", 256]);
  sudahDiisi(j, "disk");
  j.disk = 1000;
  catatBacaan(j, ["ram"]);
  assert.deepEqual([j.belum, j.disk], [["cpu", "gpu"], 1000]);
});
