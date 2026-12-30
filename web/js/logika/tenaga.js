/* Mengubah nama prosesor dan kartu grafis jadi angka kekuatan, supaya mesin
   pengguna bisa dibandingkan dengan syarat game. Tabelnya di data/kekuatan.js. */
import { GPU_ARC, GPU_KELOMPOK, GPU_MX, GPU_NVIDIA, GPU_NVIDIA_LAPTOP, GPU_RADEON_LAMA, GPU_RX, SATU_INTI } from "../data/kekuatan.js";
import { GRAFIS } from "../data/grafis.js";
import { bacaCpu } from "./baca-nama.js";

/* Satu nama kartu jadi angka. null kalau nggak dikenal. */
export function tenagaSatuGpu(teks, laptop = false) {
  const t = teks.toLowerCase().replace(/[()]/g, " ").replace(/(\d)-(xt|ti)/g, "$1 $2");
  let m;
  laptop = laptop || /laptop|mobile|max-q|notebook/.test(t);
  if (/\b(geforce|nvidia) ?(fx ?)?[5-7][1-9]\d{2}\b|\b(ati|radeon) (x\d{3,4}|9[2-8]\d{2})\b/.test(t)) return 0.4;   // tahun 2002 sampai 2006
  if ((m = t.match(/\bmx ?(\d{3})/))) return GPU_MX[m[1]] || 25;
  if (/\b(80[456]0)s/.test(t)) return { 8040: 115, 8050: 160, 8060: 180 }[t.match(/80[456]0/)[0]];
  if ((m = t.match(/\b(6[1-8]0|7[4-8]0|8[2-9]0)m\b/)) && !/geforce|nvidia|gt/.test(t))
    return { "610": 10, "660": 36, "680": 55, "740": 35, "760": 52, "780": 65, "820": 20, "840": 42, "860": 60, "880": 75, "890": 82 }[m[1]] || 36;
  if ((m = t.match(/vega (\d+)/))) return { 64: 135, 56: 120, 11: 25, 10: 22, 9: 22, 8: 22, 7: 20, 6: 17, 5: 14, 3: 9, 2: 6 }[m[1]] || 10;
  if ((m = t.match(/\brx ?(\d{3,4}) ?(xtx|xt|m|s)?\b/))) return GPU_RX[m[1] + (m[2] || "")] || GPU_RX[m[1]] || null;
  if ((m = t.match(/\b(r[579]|hd) ?(m?\d{3,4})x?/)) && !/intel|graphics (5|6)\d\d/.test(t)) {
    const kunci = `${m[1]} ${m[2]}`, k = Object.keys(GPU_RADEON_LAMA).filter(x => kunci.startsWith(x)).sort((a, b) => b.length - a.length)[0];
    if (k) return GPU_RADEON_LAMA[k];
  }
  if ((m = t.match(/\barc.*?\b([ab]\d{3})(?!v|t)\b/))) return { b390: 110, b370: 90 }[m[1]] || GPU_ARC[m[1]] || null;
  if ((m = t.match(/\bhd ?([2-4])([4-9])\d\d\b/)) && /radeon|\bati\b|\bamd\b/.test(t)) return m[2] < 7 ? 3 : m[1] === "4" ? 10 : 6;   // tahun 2007 sampai 2009
  if (/\barc\b/.test(t)) return /140v/.test(t) ? 62 : /130v/.test(t) ? 55 : /140t/.test(t) ? 55 : /130t/.test(t) ? 45 : 50;
  if (/iris/.test(t)) return /iris xe/.test(t) ? 32 : /pro.*580/.test(t) ? 30 : /plus.*6[45]5|g7|550/.test(t) ? 20 : /5100|6100/.test(t) ? 10 : 16;
  if (/uhd|\bhd\b|hd graphics/.test(t) && !/radeon|amd/.test(t)) {
    m = t.match(/(\d{3,4})/);
    const n = m ? +m[1] : 0;
    return n ? { 770: 17, 750: 16, 730: 12, 710: 7, 630: 10, 620: 9, 617: 8, 615: 8, 610: 6, 605: 5, 600: 4, 530: 9, 520: 7, 515: 6, 510: 6, 505: 4, 500: 3.5, 405: 3, 400: 2.5, 6000: 8, 5600: 7, 5500: 6, 5300: 5, 5000: 7, 4600: 6, 4400: 4.5, 4200: 4, 4000: 4, 3000: 2, 2500: 2, 2000: 1.5 }[n] || 6 : /uhd/.test(t) ? 14 : 3;
  }
  if ((m = t.match(/\b(rtx|gtx|gt|geforce|nvidia) ?(\d{3,4}) ?(ti|super|m)?\b/))) {
    const [, , no, akhir = ""] = m, k = no + (akhir === "m" ? "" : akhir);
    if (/^[89][46]00$/.test(no)) return 3;
    if (/^[89]800$/.test(no)) return 8;
    return (laptop || akhir === "m") && GPU_NVIDIA_LAPTOP[k] || GPU_NVIDIA[k] || GPU_NVIDIA[no] || null;
  }
  return null;
}

/* Teks syaratnya sama terus, sedangkan skor dihitung ulang tiap slider bergeser */
function ingat(f) {
  const sudah = new Map();
  return teks => { if (!sudah.has(teks)) sudah.set(teks, f(teks)); return sudah.get(teks); };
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
  const satu = SATU_INTI[cpu] && (SATU_INTI[cpu][gen] || gen && Math.max(...Object.values(SATU_INTI[cpu])));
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
const KELAS = [4, 12, 40, 120];   // untuk kelompok grafis tambahan
export function tenagaMesin(j) {
  const laptop = /\d(u|h|hs|hx|hq|p|g[1-7])\b/i.test(j.namaCpu || "");
  const gpu = (id, nama) => !id || id === "tahu" || id === "tanpa" ? null : nama && tenagaSatuGpu(nama, laptop) || GPU_KELOMPOK[id] || KELAS[GRAFIS[id]?.kelas] || null;
  const dua = [gpu(j.gpu, j.namaGpu), gpu(j.gpu2, j.namaGpu2)].filter(Boolean);
  // Nama umum "Radeon Graphics" dipakai Vega di laptop dan RDNA 2 dua unit di desktop
  return { gpu: dua.length ? Math.max(...dua) : null, cpu: tenagaCpu(j.cpu, j.gen, j.namaCpu), cpuTebak: !j.namaCpu };
}
