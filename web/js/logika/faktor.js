/* Faktor-faktor skor. Tiap fungsi menilai satu hal saja.

   Yang diterima: os, j (hasil lengkapi), dan tempat menulis hasilnya:
     tambah(label, poin)  menambah atau mengurangi skor
     plus, minus          alasan yang ditampilkan ke pengguna
     coret                alasan OS ini nggak bisa dipakai */
import { EDISI, OS_LIST, SETELAN, cariDataGame } from "../data/gudang.js";
import { teksOpsi } from "../data/pertanyaan.js";
import { angka, awalKecil, namaPenuh, tulisDisk, tulisRam } from "../util.js";
import { cariJalan } from "./aplikasi.js";
import { cariGame } from "./game.js";

/* Cuma ditawarkan kalau kebiasaannya memang itu */
const KHUSUS = { server: "Khusus server, tanpa tampilan desktop.", keamanan: "Khusus pengujian keamanan, bukan buat dipakai harian." };

/* RAM paling sedikit (GB) menurut berat desktop-nya. Syarat distro kadang cuma menghitung sistem dasar. */
const ramDesktop = os => SETELAN.ramdesktop[["sangatringan", "ringan", "sedang", "berat"][os.berat]];

/* Catatan yang cuma muncul di mesin tertentu. Teks dan poinnya di kolom "khas" tiap OS di database. */
const KONDISI = {
  terlalutua: (j, os) => j.era < os.min.era,
  vulkan: j => j.vulkan === "tidak",
  quadcore: j => j.tenaga === 0,
  avx2: j => j.avx2 === false,
  driverlama: j => j.driverLama,
  bisawin11: j => j.era >= 4 && j.ram >= 4 && j.disk >= 64
};
function catatanKhas({ os, j, tambah, plus, minus, coret }, ...jenis) {
  const punya = os.khas || [], induk = (OS_LIST.find(o => o.id === os.mirip)?.khas || []).filter(k => k.jika === "driverlama");   // turunannya memakai driver yang sama
  let kena = 0;
  for (const k of [...punya, ...induk.filter(k => !punya.some(p => p.jika === k.jika))]) {
    if (!jenis.includes(k.jika) || !KONDISI[k.jika](j, os)) continue;
    const teks = k.teks.replace("{prosesor}", j.cpu === "tahu" ? "Prosesor setua itu umumnya" : j.sebutCpu);
    kena++;
    if (k.coret) { coret.push(teks); continue; }
    if (k.poin) tambah(k.label || "Catatan khas distronya", k.poin);
    (k.poin > 0 ? plus : minus).push(teks);
  }
  return kena;
}

/* OS yang nggak lolos di sini langsung dicoret */
export function syaratMinimum(k) {
  const { os, j, coret } = k;
  const ramMin = j.bit32 && os.min.ram32 ? os.min.ram32 : os.min.ram;
  if (j.bit32 && !os.min.bit32) coret.push("Nggak punya versi 32-bit.");
  if (j.ram < ramMin) coret.push(`Butuh RAM minimal ${angka(ramMin)} GB.`);
  else if (os.desktop && j.ram < ramDesktop(os)) coret.push(`${os.namaDesktop} butuh RAM sekitar ${angka(ramDesktop(os))} GB.`);
  if (j.disk < os.min.disk) coret.push(`Butuh disk minimal ${angka(os.min.disk)} GB.`);
  if (os.wajibSsd && j.tipeDisk === "hdd") coret.push("Minta SSD, bukan HDD.");
  if (j.era < os.min.era && !catatanKhas(k, "terlalutua")) coret.push("Prosesornya terlalu tua buat OS ini.");
  catatanKhas(k, "vulkan", "quadcore");
  if (os.khusus && !j.sifat.includes(os.khusus)) coret.push(KHUSUS[os.khusus]);
  else if (os.khusus === "server" && (j.wajib.length || j.game.length)) coret.push("Tanpa tampilan desktop, jadi aplikasi dan game-mu nggak bisa dibuka.");
}

/* Rata-rata berbobot: yang dipakai tiap hari dihitung tiga kali yang jarang */
export function pemakaian({ os, j, tambah, plus }) {
  const bobot = j.guna.reduce((n, g) => n + j.bobot[g], 0);
  const rata = bobot ? j.guna.reduce((n, g) => n + (os.guna[g] ?? 6) * j.bobot[g], 0) / bobot : 6;
  tambah("Nilai dasar", 30);
  tambah("Cocok sama pemakaianmu", rata * 4.5);
  // Kalau cuma buat server, desktop cuma makan RAM. Pemula tetap lebih gampang dengan desktop.
  if (os.khusus === "server" && j.guna.length === 1 && j.guna[0] === "server" && j.level > 1) {
    tambah("Tanpa desktop, pas buat server", 3);
    plus.push("Nggak ada desktop yang makan RAM, jadi utuh buat server.");
  }
  if (os.geser) tambah("Masa dukungannya hampir habis", os.geser);
}

/* RAM lega atau pas-pasan buat desktop-nya */
export function ram({ os, j, tambah, plus, minus }) {
  const ramTampil = tulisRam(j.ram);
  if (j.ram >= os.nyaman) {
    tambah(`RAM ${ramTampil} sudah lega`, 15);
    plus.push(`RAM ${ramTampil} sudah lega buat ${namaPenuh(os)}.`);
  } else {
    tambah(`RAM ${ramTampil} masih pas-pasan`, 3);
    minus.push(`RAM ${ramTampil} cukup buat jalan, tapi baru lega di ${os.nyaman} GB.`);
  }
  if (os.jenis === "windows" && j.ram > 128) minus.push("Edisi Home cuma bisa memakai RAM 128 GB. Ambil edisi Pro supaya terpakai semua.");
  if (os.hemat && j.ram >= 8 && j.gaya !== "ringan") {
    tambah("Terlalu sederhana buat mesinmu", os.berat === 0 ? -22 : -11);
    minus.push("Mesinmu sanggup menjalankan yang lebih lengkap dari ini.");
  }
}

/* Jenis disk, dan muat atau nggaknya game pilihan */
export function disk({ os, j, tambah, plus, minus }) {
  if (j.tipeDisk === "hdd") {
    if (os.berat >= 3) { tambah("Berat buat HDD", -8); minus.push("Bakal terasa lambat di HDD."); }
    else if (os.berat === 2) tambah("Agak berat buat HDD", -2);
    else { tambah("Ringan buat HDD", 2); plus.push("Cukup ringan buat HDD."); }
  } else tambah("Pakai SSD", 3);
  const ruangGame = j.game.reduce((n, id) => n + (cariDataGame(id).disk || 0), 0), butuh = Math.ceil(os.min.disk + ruangGame);
  if (ruangGame && butuh > j.disk) {
    tambah("Disk nggak muat semua game", -Math.min(12, 4 + (butuh - j.disk) / 25));
    minus.push(`OS dan game pilihanmu butuh sekitar ${butuh} GB, diskmu ${tulisDisk(j.disk)}.`);
  }
}

/* Tingkat kesulitan dibanding pengalaman pengguna */
export function pengalaman({ os, j, tambah, plus, minus }) {
  if (os.level > j.level) {
    tambah("Lebih sulit dari pengalamanmu", -15 * (os.level - j.level));
    minus.push("Butuh pengalaman Linux lebih dari yang kamu punya sekarang.");
  } else if (os.level === 1 && j.level === 1) {
    plus.push("Ramah buat yang baru pertama pindah.");
  } else if (os.level > 1 && (os.levelDistro || os.level) === j.level) {
    tambah("Pas sama pengalamanmu", 5);
    plus.push("Pas sama pengalamanmu di Linux.");
  }
}

/* Edisi andalan, dan selera desktop kalau pengguna memilihnya */
export function selera({ os, j, tambah, plus, minus }) {
  if (os.andalan && EDISI[os.id] && Object.keys(EDISI[os.id]).length > 1) tambah("Edisi andalan distronya", 2);

  if (j.gaya !== "bebas") {
    const gaya = os.gaya || (os.jenis === "windows" ? ["windows"] : os.jenis === "flex" ? ["ringan"] : null);
    if (gaya?.includes(j.gaya)) {
      tambah("Desktop-nya sesuai seleramu", 10);
      plus.push(`Tampilannya ${teksOpsi("gaya", j.gaya).toLowerCase()}, sesuai seleramu.`);
    } else if (gaya) {
      tambah("Desktop-nya kurang sesuai selera", -10);
      minus.push(`Desktop-nya bukan tipe yang ${teksOpsi("gaya", j.gaya).toLowerCase()}.`);
    }
  }
}

/* Kekuatan dan umur prosesor */
export function prosesor(k) {
  const { os, j, tambah, plus, minus } = k;
  if (j.tenaga === 0) {
    if (os.berat >= 3) { tambah("Berat buat prosesor sekelas ini", -8); minus.push(`${j.sebutCpu} bakal ngos-ngosan menjalankan ini.`); }
    else if (os.berat === 2) tambah("Agak berat buat prosesor sekelas ini", -3);
    else { tambah("Enteng buat prosesormu", 3); plus.push(`Cukup enteng buat ${j.sebutCpu}.`); }
  }
  catatanKhas(k, "avx2");
  if (os.kernelLama && j.baru) {
    tambah("Kernel-nya lebih tua dari perangkatmu", -7);
    minus.push("Perangkat sebaru ini lebih aman di distro yang kernel-nya baru.");
  }
}

/* Driver, Vulkan, dan kenyamanan main game */
export function grafis(k) {
  const { os, j, tambah, plus, minus } = k;
  if (j.merekGpu === "nvidia" && os.nvidia !== 0) {
    tambah("Dukungan driver NVIDIA", os.nvidia * 4);
    if (os.nvidia > 0 && os.jenis === "linux") plus.push("Driver NVIDIA gampang dipasang.");
    if (os.nvidia < 0) minus.push("Driver NVIDIA perlu langkah tambahan.");
  }
  catatanKhas(k, "driverlama");
  const main = j.guna.includes("game") || j.wajib.includes("steam") || j.game.length > 0;
  if (main && os.jenis === "linux" && j.vulkan !== "ya") {
    tambah("Vulkan buat game terbatas", j.vulkan === "tidak" ? -9 : -4);
    minus.push(j.vulkan === "tidak" ? "Grafismu belum punya Vulkan 1.3, jadi banyak game Windows nggak jalan di Proton."
                                    : "Vulkan 1.3 di grafismu belum pasti, jadi sebagian game bisa gagal.");
  }
  const niatMain = Math.max(j.penting.steam || 0, ...j.game.map(id => j.pentingGame[id]));
  if (niatMain && os.jenis !== "flex") tambah("Kenyamanan buat main game", (os.guna.game - 6) * niatMain / 3);
  if (j.merekGpu === "amd" && main && os.jenis === "linux") {
    tambah("Driver AMD Radeon menyatu", 3);
    plus.push("Driver AMD Radeon sudah menyatu di Linux.");
  }
  if (j.merekGpu === "intel" && os.jenis === "linux" && !main) plus.push("Driver grafis Intel sudah menyatu, nggak perlu pasang apa-apa.");
}

/* Aplikasi: dicari jalan keluarnya satu per satu. Cuma yang "Wajib" (3) bisa
   mencoret OS. Sisanya mengurangi skor sesuai pentingnya. */
export function aplikasi({ os, j, tambah, plus, minus, coret, abaikanWajib }) {
  const jalan = j.wajib.map(id => ({ ...cariJalan(id, os, j), tingkat: j.penting[id] }));
  jalan.forEach(a => {
    if (a.gagal && a.tingkat === 3 && !abaikanWajib) { coret.push(a.ringkas); return; }
    if (a.gagal) { tambah(`${a.app.nama} nggak jalan`, -5 * a.tingkat); minus.push(a.ringkas); return; }
    tambah(a.dipakai ? `${a.app.nama} lewat jalur lain` : `${a.app.nama} terlalu berat`, a.poin * a.tingkat / 3);
    (a.berat || a.poin <= -14 ? minus : plus).push(a.ringkas);
  });
  return jalan;
}

/* Game: sama seperti aplikasi, tapi diringkas supaya daftar panjang tetap enak dibaca */
export function game({ os, j, tambah, plus, minus, coret, abaikanWajib }) {
  const semua = j.game.map(id => ({ ...cariGame(id, os, j), tingkat: j.pentingGame[id] }));
  const sebut = daftar => daftar.map(a => a.app.nama).join(", ");
  const mati = semua.filter(a => a.gagal), matiWajib = mati.filter(a => a.tingkat === 3), hidup = semua.filter(a => !a.gagal);
  if (matiWajib.length && !abaikanWajib) coret.push(`Nggak bisa menjalankan ${sebut(matiWajib)}.`);
  if (mati.length) {
    tambah("Game yang nggak jalan", -Math.min(35, 5 * mati.reduce((n, a) => n + a.tingkat, 0)));
    minus.push(`Nggak bisa menjalankan ${sebut(mati)}.`);
  }
  if (hidup.length) {
    tambah("Game lewat jalur lain", -Math.min(12, -hidup.reduce((n, a) => n + a.poin * a.tingkat / 3, 0)));
    const dw = hidup.filter(a => a.game.lewat === "dwproton" && a.dipakai), lain = hidup.filter(a => !dw.includes(a));
    if (lain.length) plus.push(`Bisa menjalankan ${sebut(lain)}.`);
    if (dw.length) plus.push(`${sebut(dw)} bisa jalan lewat DW-Proton.`);
  }

  // Kuat atau nggaknya mesin menjalankan game sama di semua OS, jadi cuma diberi tahu tanpa poin
  const berat = hidup.filter(a => a.nilai === 0 && !a.coba && !a.tergantung), coba = hidup.filter(a => a.coba), lancar = hidup.filter(a => a.nilai === 2);
  if (berat.length) minus.push(`${sebut(berat)} bakal berat di spekmu, di OS mana pun.`);
  if (coba.length) minus.push(`${sebut(coba)} di bawah syarat minimum, jadi mungkin cuma jalan di 720p setelan terendah.`);
  if (lancar.length) plus.push(`${sebut(lancar)} harusnya lancar di spekmu.`);
  return semua;
}

/* Versi yang sudah atau hampir ditinggal pembuatnya */
export function dukungan(k) {
  const { os, tambah, minus } = k;
  if (os.rilis?.habis && new Date(os.rilis.habis) < new Date()) { tambah("Versinya sudah nggak didukung", -20); minus.push("Versi ini sudah nggak dapat update keamanan."); }
  catatanKhas(k, "bisawin11");   // Windows 10 cuma masuk akal kalau Windows 11 nggak bisa
}

/* Pemakaian yang paling kuat dan paling lemah, tanpa poin */
export function kuatLemah({ os, j, plus, minus }) {
  const kuat = j.guna.filter(g => os.guna[g] >= 8), lemah = j.guna.filter(g => os.guna[g] <= 4);
  if (kuat.length) plus.unshift("Kuat buat " + kuat.map(g => awalKecil(teksOpsi("guna", g))).join(", ") + ".");
  if (lemah.length) minus.push("Kurang pas buat " + lemah.map(g => awalKecil(teksOpsi("guna", g))).join(", ") + ".");
}
