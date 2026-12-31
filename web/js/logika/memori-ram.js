/* Tipe RAM: cocok nggaknya dengan prosesor, dan sampai berapa bisa ditambah.
   Tipe yang didukung tiap seri ada di database (kolom ddr di backend/data/prosesor.json). */
import { SETELAN } from "../data/gudang.js";
import { genDari } from "../data/prosesor.js";

/* Paling banyak di komputer biasa, dari database. Papan server bisa jauh lebih besar. */
const maks = n => SETELAN.maksddr[`ddr${n}`] || Infinity;
const sebut = n => n > 1 ? `DDR${n}` : "DDR";

export function ddrDidukung(j) {
  if (/\b7[357]30u/i.test(j.namaCpu || "")) return [4];   // Ryzen 7030 itu Ryzen 5000 yang diberi nama baru
  if (j.cpu === "ryzen" && j.gen === "7000" && j.namaCpu) return [5];
  return genDari(j).ddr || [];
}

/* Angka DDR-nya, dari jawaban atau dari prosesor yang cuma mendukung satu tipe. null kalau belum pasti. */
export function ddrMesin(j) {
  if (+j.tipeRam) return +j.tipeRam;
  const d = ddrDidukung(j);
  return j.tipeRam !== "lp" && d.length === 1 ? d[0] : null;
}

/* Di mesin yang bisa DDR4 atau DDR5, grafis bawaannya lebih pelan dengan DDR4 karena memorinya dipakai bersama */
export const pelanKarenaRam = j => { const d = ddrDidukung(j); return ddrMesin(j) === 4 && d.includes(5); };

/* Bisa ditambah sampai sebesar itu atau nggak */
export const ramBisaJadi = (j, gb) => j.tipeRam !== "lp" && (j.cpu === "xeon" || gb <= maks(ddrMesin(j)));
export const namaRam = j => j.tipeRam === "lp" ? "LPDDR" : ddrMesin(j) ? sebut(ddrMesin(j)) : "";

/* Satu kalimat di bawah pilihan RAM */
export function infoRam(j) {
  const d = ddrDidukung(j), n = ddrMesin(j), daftar = d.map(sebut).join(" atau ");
  const siapa = j.cpu === "tahu" ? `Komputer keluaran ${genDari(j).s}` : j.namaCpu || genDari(j).s;
  if (j.tipeRam === "lp") return "LPDDR menyatu di papan, jadi kapasitasnya nggak bisa ditambah.";
  if (+j.tipeRam && d.length && !d.includes(n)) return `${siapa} biasanya pakai ${daftar}, bukan ${sebut(n)}. Cek lagi salah satunya.`;
  if (!ramBisaJadi(j, j.ram)) return `${sebut(n)} di komputer biasa paling banyak ${maks(n)} GB. Cek lagi kapasitas atau tipenya.`;
  if (genDari(j).bit32 && j.ram > 4) return "Prosesor 32-bit umumnya cuma bisa memakai sekitar 4 GB.";
  if (!+j.tipeRam && d.length) return d.length === 1 ? `Dari prosesornya, RAM-mu ${daftar}.` : `${siapa} bisa pakai ${daftar}. Kotak tempel di atas bisa membaca tipenya.`;
  if (pelanKarenaRam(j) && !j.gpu2 && !["tahu", "tanpa"].includes(j.gpu)) return "Dengan DDR4, grafis bawaannya sedikit lebih pelan buat game dibanding DDR5.";
  return "";
}
