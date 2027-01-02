/* Pertanyaan di form, langkah slider, dan contoh spek. */

import { APLIKASI, KEBIASAAN } from "./gudang.js";

/* Langkah slider RAM dan disk dalam GB */
export const LANGKAH_RAM = [0.5, 1, 2, 3, 4, 6, 8, 12, 16, 20, 24, 32, 40, 48, 64, 96, 128, 192, 256];
export const LANGKAH_DISK = [16, 24, 32, 48, 64, 96, 128, 256, 512, 1000, 2000, 4000];
/* Kapasitas asli jarang pas, misalnya SSD 512 GB terbaca 477. Ambil langkah terdekat. */
export const langkahTerdekat = (gb, langkah = LANGKAH_DISK) => langkah.reduce((a, b) => Math.abs(Math.log(b / gb)) < Math.abs(Math.log(a / gb)) ? b : a);

/* Arti angka 0 sampai 3 di slider */
export const KATA = {
  guna: ["Nggak pernah", "Jarang", "Sering", "Tiap hari"],
  wajib: ["Nggak perlu", "Kalau bisa", "Penting", "Wajib"],
  game: ["Nggak perlu", "Kalau bisa", "Penting", "Wajib"]
};

/* Pertanyaan dan pilihannya. tipe "satu" = pilih satu,
   "daftar" = slider 0–3, dan yang tampil cuma yang ditambahkan lewat laci */
export const PILIHAN = {
  tipeRam: { tipe: "satu", opsi: [
    { v: "1", t: "DDR" }, { v: "2", t: "DDR2" }, { v: "3", t: "DDR3" }, { v: "4", t: "DDR4" },
    { v: "5", t: "DDR5" }, { v: "lp", t: "LPDDR" }, { v: "tahu", t: "Nggak tahu" } ] },
  tipeDisk: { tipe: "satu", opsi: [
    { v: "hdd", t: "HDD", k: "Piringan, agak bersuara" },
    { v: "ssd", t: "SSD", k: "Termasuk NVMe" } ] },
  guna: { tipe: "daftar", get opsi() { return KEBIASAAN.filter(k => k.tampil !== false).map(k => ({ v: k.id, t: k.nama })); } },
  wajib: { tipe: "daftar", get opsi() { return Object.values(APLIKASI).map(a => ({ v: a.id, t: a.pilihan || a.nama })); } },   // dari database
  sikap: { tipe: "satu", opsi: [
    { v: "ganti", t: "Pengganti boleh", k: "Asal filenya kebuka dan kerjaan beres" },
    { v: "wine", t: "Mau coba Wine", k: "Aplikasi aslinya, biasanya versi lama" },
    { v: "asli", t: "Harus versi asli terbaru", k: "Nggak bisa ditawar" } ] },
  gaya: { tipe: "satu", opsi: [
    { v: "bebas", t: "Bebas, pilihkan" }, { v: "windows", t: "Mirip Windows" }, { v: "modern", t: "Modern dan bersih" },
    { v: "atur", t: "Bisa diatur sesukanya" }, { v: "ringan", t: "Sederhana dan ringan" }, { v: "keyboard", t: "Serba keyboard" } ] },
  level: { tipe: "satu", opsi: [
    { v: 1, t: "Belum pernah pakai Linux" }, { v: 2, t: "Pernah coba-coba" }, { v: 3, t: "Nyaman di terminal" } ] }
};

/* Contoh siap klik */
export const CONTOH = {
  lama:   { ram: 4, cpu: "core", gen: "4", gpu: "hd4", gpu2: "", tipeDisk: "hdd", disk: 512, guna: { web: 3, kantor: 2 }, wajib: {}, game: {}, level: 1 },
  kuliah: { ram: 8, cpu: "core", gen: "11", gpu: "irisxe", gpu2: "", tipeDisk: "ssd", disk: 512, guna: { web: 3, kantor: 3, koding: 2 }, wajib: { office: 1 }, game: {}, level: 1 },
  gaming: { ram: 16, cpu: "ryzen", gen: "7000", gpu: "radeong", gpu2: "rx7000", tipeDisk: "ssd", disk: 1000, namaCpu: "Ryzen 5 7600", guna: { game: 3, web: 1 }, wajib: { steam: 3 }, game: { zzz: 2, eldenring: 2 }, level: 1 },
  jadul:  { ram: 1, cpu: "atom", gen: "32", gpu: "gma", gpu2: "", tipeDisk: "hdd", disk: 64, guna: { web: 2 }, wajib: {}, game: {}, level: 2 }
};
for (const k in CONTOH) CONTOH[k] = { tipeRam: "tahu", sikap: "ganti", gaya: "bebas", saklar32: false, namaCpu: "", namaGpu: "", namaGpu2: "", belum: [], asli: [], ...CONTOH[k] };

/* Versi pendeknya, untuk dipakai di tengah kalimat */
export function teksOpsi(grup, v) {
  const o = PILIHAN[grup].opsi.find(x => x.v === v);
  return o ? (o.s || o.t) : "";
}
