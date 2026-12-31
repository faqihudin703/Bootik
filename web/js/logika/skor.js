/* Menghitung kecocokan. Tanpa AI, tanpa server.

   Tiap OS mulai dari 30 poin, lalu tiap faktor (faktor.js) menambah atau
   mengurangi. Semuanya dicatat di "rinci" supaya bisa ditampilkan apa adanya.
   OS yang nggak lolos syarat minimum dicoret. */
import { OS_LIST } from "../data/gudang.js";
import { rakitEdisi } from "./edisi.js";
import * as faktor from "./faktor.js";
import { lengkapi } from "./perangkat.js";

function nilaiOS(os, j, abaikanWajib) {
  const plus = [], minus = [], coret = [], rinci = [];
  const tambah = (label, poin) => { poin = Math.round(poin); if (poin) rinci.push({ label, poin }); };
  const jumlah = () => rinci.reduce((n, r) => n + r.poin, 0);
  const k = { os, j, abaikanWajib, tambah, plus, minus, coret };

  faktor.syaratMinimum(k);
  faktor.pemakaian(k);
  faktor.ram(k);
  faktor.disk(k);
  faktor.pengalaman(k);
  faktor.selera(k);
  faktor.prosesor(k);
  faktor.grafis(k);
  const jalan = faktor.aplikasi(k);
  const main = faktor.game(k);
  faktor.dukungan(k);
  faktor.kuatLemah(k);

  const mentah = jumlah();
  if (mentah > 100) tambah("Dibatasi maksimal 100", 100 - mentah);
  if (mentah < 0) tambah("Dibatasi minimal 0", -mentah);
  return { os, skor: jumlah(), mentah, plus, minus, coret, rinci, jalan, main };
}

/* Nilai semua edisi satu distro. Yang terbaik mewakili distronya. */
function nilaiDistro(os, j, abaikanWajib) {
  // Edisi tanpa desktop nggak perlu disebut ke yang nggak butuh server, kecuali distronya memang cuma punya itu
  const rakit = rakitEdisi(os), buatDia = rakit.filter(e => j.sifat.includes("server") || !e.desktop || e.khusus !== "server");
  const semua = (buatDia.length ? buatDia : rakit).map(e => nilaiOS(e, j, abaikanWajib));
  const lolos = semua.filter(h => !h.coret.length).sort((a, b) => b.mentah - a.mentah);   // mentah: sebelum dibatasi 100
  const wakil = lolos[0] || [...semua].sort((a, b) => a.coret.length - b.coret.length || a.os.berat - b.os.berat)[0];
  return { ...wakil, edisi: lolos, edisiGugur: semua.filter(h => h.coret.length) };
}

export function hitung(jawaban) {
  const j = lengkapi(jawaban);
  let semua = OS_LIST.map(os => nilaiDistro(os, j, false));
  let kompromi = false;
  // Kalau aplikasi wajibnya bikin semua OS gugur, cari yang paling mendekati
  if (!semua.some(h => !h.coret.length)) {
    semua = OS_LIST.map(os => nilaiDistro(os, j, true));
    kompromi = true;
  }
  const lolos = semua.filter(h => !h.coret.length).sort((a, b) => b.mentah - a.mentah);
  const gugur = semua.filter(h => h.coret.length);
  return { lolos, gugur, kompromi };
}
