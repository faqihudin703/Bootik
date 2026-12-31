/* Mengubah nama prosesor dan kartu grafis jadi angka kekuatan, supaya mesin
   pengguna bisa dibandingkan dengan syarat game. Angkanya dari database (backend/data/skor.json).

   Grafis  : GTX 1060 6 GB = 100
   Prosesor: Core i5-8400 = 100, tabel "inti" berisi kekuatan satu intinya
   Cukup buat membedakan "kurang", "pas", dan "lega", tapi bukan buat menebak FPS.

   Grafis bawaan dicocokkan dengan skor 3DMark Fire Strike Graphics (technical.city dan Notebookcheck,
   Desember 2026): dibagi 130, karena GTX 1060 dapat 12.984. Yang Intel dikurangi sekitar sepersepuluh,
   karena hasilnya di 3DMark biasanya lebih bagus daripada di game. Sisanya perkiraan pembuat.

   kelompok     : dipakai kalau cuma tahu kelompoknya (lihat GRAFIS), diambil yang paling lemah
   kelompokatas : yang paling kuat, supaya ketahuan kalau jawabannya tergantung tipenya
   vegabaru     : Vega di Ryzen 4000 dan 5000, jauh lebih kencang dari Vega bernomor sama sebelumnya */
import { GRAFIS, SKOR } from "../data/gudang.js";
import { bacaCpu } from "./baca-nama.js";
import { pelanKarenaRam } from "./memori-ram.js";

/* Satu nama kartu jadi angka. null kalau nggak dikenal. */
export function tenagaSatuGpu(teks, laptop = false) {
  const t = teks.toLowerCase().replace(/[()]/g, " ").replace(/(\d)-(xt|ti)/g, "$1 $2");
  let m;
  laptop = laptop || /laptop|mobile|max-q|notebook/.test(t);
  if (/\b(geforce|nvidia) ?(fx ?)?[5-7][1-9]\d{2}\b|\b(ati|radeon) (x\d{3,4}|9[2-8]\d{2})\b/.test(t)) return SKOR.umum.jadul;   // tahun 2002 sampai 2006
  if ((m = t.match(/\bmx ?(\d{3})/))) return SKOR.mx[m[1]] || 25;
  if ((m = t.match(/\b80[456]0s/))) return SKOR.radeonbawaan[m[0]];
  if ((m = t.match(/\b([6-9]\d0)m\b/)) && SKOR.radeonbawaan[m[1]] && !/geforce|nvidia|gt/.test(t))
    return SKOR.radeonbawaan[m[1]];
  if ((m = t.match(/vega (\d+)/))) return SKOR.vegalama[m[1]] || 10;
  if ((m = t.match(/\brx ?(\d{3,4}) ?(xtx|xt|m|s)?\b/))) return SKOR.rx[m[1] + (m[2] || "")] || SKOR.rx[m[1]] || null;
  if ((m = t.match(/\b(r[579]|hd) ?(m?\d{3,4})x?/)) && !/intel|graphics (5|6)\d\d/.test(t)) {
    const kunci = `${m[1]} ${m[2]}`, k = Object.keys(SKOR.radeonlama).filter(x => kunci.startsWith(x)).sort((a, b) => b.length - a.length)[0];
    if (k) return SKOR.radeonlama[k];
  }
  if ((m = t.match(/\barc.*?\b([ab]\d{3})(?!v|t)\b/))) return SKOR.arcbawaan[m[1]] || SKOR.arc[m[1]] || null;
  if ((m = t.match(/\bhd ?([2-4])([4-9])\d\d\b/)) && /radeon|\bati\b|\bamd\b/.test(t)) return SKOR.umum[m[2] < 7 ? "radeon hd 2600" : m[1] === "4" ? "radeon hd 4800" : "radeon hd 3800"];   // tahun 2007 sampai 2009
  if (/\barc\b/.test(t)) return SKOR.arcbawaan[t.match(/\b\d{3}[vt]\b/)?.[0]] || SKOR.arcbawaan.polos;
  if (/iris/.test(t)) return SKOR.umum[/iris xe/.test(t) ? "irisxe" : /pro.*580/.test(t) ? "iris pro 580" : /plus.*6[45]5|g7|550/.test(t) ? "iris plus" : /5100|6100/.test(t) ? "iris lama" : "iris"];
  if (/uhd|\bhd\b|hd graphics/.test(t) && !/radeon|amd/.test(t)) {
    m = t.match(/(\d{3,4})/);
    const n = m ? +m[1] : 0;
    return n ? SKOR.intelhd[n] || 6 : SKOR.intelhd[/uhd/.test(t) ? "uhd polos" : "polos"];
  }
  if ((m = t.match(/\b(rtx|gtx|gt|geforce|nvidia) ?(\d{3,4}) ?(ti|super|m)?\b/))) {
    const [, , no, akhir = ""] = m, k = no + (akhir === "m" ? "" : akhir);
    if (/^[89][46]00$/.test(no)) return SKOR.umum["geforce 8600"];
    if (/^[89]800$/.test(no)) return SKOR.umum["geforce 8800"];
    return (laptop || akhir === "m") && SKOR.nvidialaptop[k] || SKOR.nvidia[k] || SKOR.nvidia[no] || null;
  }
  return null;
}

/* Teks syaratnya sama terus, sedangkan skor dihitung ulang tiap slider bergeser */
function ingat(f) {
  let sudah = new Map(), tabel = SKOR;
  return teks => {
    if (tabel !== SKOR) { sudah = new Map(); tabel = SKOR; }   // datanya baru diganti dari backend
    if (!sudah.has(teks)) sudah.set(teks, f(teks));
    return sudah.get(teks);
  };
}

/* Syarat game menulis beberapa kartu yang dianggap setara. Pakai yang paling ringan.
   Arc terpisah dilewati, karena biasanya ditulis jauh di bawah kartu lain di baris yang sama. */
export const tenagaSyaratGpu = ingat(teks => {
  const pecah = (teks || "").split(/\s*(?:\/|\||,|;| or | atau )\s*/i);
  const nilai = pecah.filter(p => !/\barc a\d/i.test(p)).map(p => tenagaSatuGpu(p)).filter(Boolean);
  return nilai.length ? Math.min(...nilai) : null;
});

/* ---------- Prosesor ---------- */
function intiCpu(c, t) {
  const m = t.match(/(\d{3,5}) ?([a-z]{0,2}\d?)/), n = m ? +m[1] : 0, x = m ? m[2] : "";
  const tier = +(t.match(/\bi([3579])/) || t.match(/(?:ryzen|core|ultra|r)(?: ai)?[ -]?([3579])\b/) || [0, 5])[1];
  const g = +c.gen || 13, hemat = /^(u|y|g[1-7])/.test(x), laptop = hemat || /^(h|p$|m$|qm|mq|v$)/.test(x);
  let inti;
  if (c.cpu === "core") {
    if (g >= 12) inti = tier === 3 ? 5 : hemat ? 6 : 8;
    else if (hemat) inti = g >= 8 ? (tier === 3 && g !== 9 ? 2.6 : 5.2) : 2.6;
    else if (/^m$/.test(x) || tier === 3 && g < 8) inti = 2.6;
    else if (g < 8) inti = tier >= 7 ? 5.2 : 4;
    else inti = tier === 3 ? (g >= 10 ? 5.2 : 4) : tier === 5 ? (g >= 10 ? 7.5 : x === "h" ? 5.2 : 6) : 8;
  } else if (c.cpu === "ryzen") {
    const empat = tier === 3 || ["2000u"].includes(c.gen) || c.gen === "3000" && laptop || [1400, 1500, 3400].includes(n) || Math.floor(n / 10) % 10 === 2 && c.gen === "7000";
    inti = empat ? ([1200, 1300, 2200, 3200, 2300, 3300].includes(n) && x !== "x" ? 4 : 5.2) : tier === 5 ? 7.5 : 8;
  } else if (c.cpu === "ultra") inti = 8;
  else if (c.cpu === "xeon") {   // E5 intinya banyak tapi lebih pelan
    const kecil = /e3-|e-2/.test(t);
    return { inti: kecil ? 5.2 : c.gen === "0" ? 5 : 8, faktor: kecil || ["w", "0"].includes(c.gen) ? 1 : 0.85 };
  }
  else if (c.cpu === "amdlain") inti = /fx.*[68]\d{3}/.test(t) ? 5 : /fx|a10|a8/.test(t) ? 4 : 2.6;
  else inti = c.cpu === "celeron" && c.gen === "n" ? 4 : /core 2 quad|\bq\d{4}/.test(t) ? 4 : 2;
  return { inti, faktor: hemat ? 0.82 : laptop ? 0.93 : 1 };
}
export function tenagaCpu(cpu, gen, nama = "") {
  // Seri tambahan belum ada di tabel, jadi dianggap sekuat seri terkuat di keluarganya
  const seri = Object.keys(SKOR.inti).filter(k => k.startsWith(`${cpu}:`));
  const satu = SKOR.inti[`${cpu}:${gen}`] || gen && seri.length && Math.max(...seri.map(k => SKOR.inti[k]));
  if (!satu) return null;
  const { inti, faktor } = intiCpu({ cpu, gen }, nama.toLowerCase());
  // Game rata-rata nggak memakai lebih dari enam inti dengan penuh
  return satu * faktor * (0.35 + 0.65 * Math.min(inti, 7.5) / 6);
}
export const tenagaSyaratCpu = ingat(teks => {
  const nilai = (teks || "").split(/\s*(?:\/|\||,|;| or | atau )\s*/i).map(p => {
    const t = p.replace(/\b(i[3579]) - (?=\d)/i, "$1-").replace(/^ryzen (\d{4})/i, "ryzen 7 $1").replace(/\br([3579])[ -](\d{4})/i, "ryzen $1 $2").replace(/^(\d{4}\w*)$/, "ryzen $1").replace(/ryzen r?(\d)[- ](\d{4})/i, "ryzen $1 $2");
    const c = bacaCpu(t);
    return c && tenagaCpu(c.cpu, c.gen, t);
  }).filter(Boolean);
  return nilai.length ? Math.min(...nilai) : null;
});

/* ---------- Tenaga mesin pengguna ---------- */

/* Sebagian nama grafis bawaan dipakai bergantian oleh chip yang jauh beda, jadi prosesornya ikut dilihat.
   null kalau namanya sudah cukup jelas. */
function tenagaBawaan(j) {
  const t = (j.namaGpu || "").toLowerCase(), cpu = (j.namaCpu || "").toLowerCase(), vega = t.match(/vega (\d)\b/);
  if (j.cpu === "ryzen") {
    if (vega && ["4000", "5000", "7000"].includes(j.gen)) return SKOR.vegabaru[vega[1]];
    if (["7000", "9000"].includes(j.gen) && j.gpu === "radeong" && !vega) return SKOR.umum["radeon 2 unit"];           // desktop, cuma dua unit
  }
  if (j.cpu === "ultra" && /intel graphics/.test(t)) return SKOR.umum[j.gen === "2" && /2[02]5(?!u)/.test(cpu) ? "ultra 2 kecil" : `ultra ${j.gen}`];   // empat inti Xe, yang 205 dan 225 cuma dua
  if (/iris plus graphics$/.test(t) && /g7/.test(cpu)) return SKOR.umum["iris plus g7"];
  if (/uhd graphics$/.test(t)) return j.cpu === "celeron" ? SKOR.umum["uhd celeron"] : j.cpu === "core" && j.gen === "10" ? SKOR.umum["uhd gen10"] : null;   // di gen 10 isinya sama dengan UHD 620 dan 630
  return null;
}
const KELAS = [4, 12, 40, 120];   // untuk kelompok grafis tambahan
/* Kalau yang dipilih cuma serinya, sekuat apa grafis terbaik di seri itu. 0 kalau tipenya sudah jelas. */
function tenagaTertinggi(j) {
  if (j.namaCpu || j.namaGpu || j.gpu2) return 0;
  if (j.cpu === "ryzen" && j.gen === "7000" && j.gpu === "radeong") return SKOR.radeonbawaan[780];   // laptopnya ada yang pakai 780M
  return SKOR.kelompokatas[`${j.gpu} ${j.gen}`] || SKOR.kelompokatas[j.gpu] || 0;
}
export function tenagaMesin(j) {
  const laptop = /\d(u|h|hs|hx|hq|p|g[1-7])\b/i.test(j.namaCpu || "");
  const gpu = (id, nama) => !id || id === "tahu" || id === "tanpa" ? null : nama && tenagaSatuGpu(nama, laptop) || SKOR.kelompok[id] || KELAS[GRAFIS[id]?.kelas] || null;
  const asli = j.gpu && tenagaBawaan(j) || gpu(j.gpu, j.namaGpu), bawaan = asli && pelanKarenaRam(j) ? asli * 0.85 : asli, dua = [bawaan, gpu(j.gpu2, j.namaGpu2)].filter(Boolean);
  return { gpu: dua.length ? Math.max(...dua) : null, gpuAtas: tenagaTertinggi(j), cpu: tenagaCpu(j.cpu, j.gen, j.namaCpu), cpuTebak: !j.namaCpu };
}
