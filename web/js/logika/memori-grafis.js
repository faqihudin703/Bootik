/* Memori untuk grafis bawaan. VRAM-nya jatah RAM yang dikunci BIOS, dan sisanya
   dipinjam dari RAM (di Linux namanya GTT, di Windows Shared GPU Memory).
   Ukurannya nggak menambah kekuatan chip-nya, jadi cuma dipakai untuk penjelasan. */
import { GRAFIS } from "../data/grafis.js";
import { angka } from "../util.js";

const keGB = (n, satuan) => parseFloat(n.replace(",", ".")) / (/^m/i.test(satuan) ? 1024 : 1);
const ANGKA = "(?:[\\d.,]+\\s*(?:[gm]i?b)?\\s*\\/\\s*)?(\\d+(?:[.,]\\d+)?)\\s*([gm])i?b";   // "0.4/2.0 GB" diambil yang belakang

/* Dari /sys/class/drm, dxdiag, Task Manager, atau tulisan bebas. null kalau VRAM-nya nggak ada. */
export function bacaMemori(teks) {
  // Kalau ada dua kartu AMD, yang VRAM-nya paling kecil itu bawaannya
  const kartu = {};
  for (const [, jalur, jenis, byte] of teks.matchAll(/^(\S*\/)mem_info_(vram|gtt)_total\s*:\s*(\d+)/gm)) (kartu[jalur] ??= {})[jenis] = byte / 1073741824;
  const bawaan = Object.values(kartu).filter(k => k.vram).sort((a, b) => a.vram - b.vram)[0];
  if (bawaan) return { vram: bawaan.vram, pinjam: bawaan.gtt || 0 };
  const cari = awal => { const m = teks.match(new RegExp(`${awal}[^\\d\\n]{0,10}${ANGKA}`, "i")); return m ? keGB(m[1], m[2]) : 0; };
  const vram = cari("dedicated (?:gpu |video )?memory") || cari("\\bvram\\b");
  return vram ? { vram, pinjam: cari("shared (?:gpu |system )?memory") || cari("\\bgtt\\b") } : null;
}

/* Yang tersimpan cuma berlaku untuk prosesor dan grafis yang sama */
export function memoriGrafis(j) {
  const m = j.memori;
  return m && !j.gpu2 && !GRAFIS[j.gpu]?.pisah && m.gpu === j.gpu && m.cpu === j.namaCpu ? m : null;
}
export const catatMemori = (j, m) => ({ vram: m.vram, pinjam: m.pinjam, gpu: j.gpu, cpu: j.namaCpu });

const tulis = gb => gb < 0.95 ? `${Math.round(gb * 1024)} MB` : `${angka(Math.round(gb * 10) / 10)} GB`;
export const tulisMemori = m => `VRAM ${tulis(m.vram)}${m.pinjam ? `, bisa pinjam ${tulis(m.pinjam)} dari RAM` : ""}`;

/* "GTX 660 (2 GB) | HD 7870 (2 GB)" jadi 2. Diambil yang paling kecil. */
export function vramSyarat(gpu) {
  const n = [...(gpu || "").matchAll(/(\d+(?:\.\d+)?)\s*([gm])b/gi)].map(m => keGB(m[1], m[2]));
  return n.length ? Math.min(...n) : 0;
}
