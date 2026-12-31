/* Cara sebuah game jalan di Linux. Daftar game-nya ada di database (backend/data/game.json),
   dan kolom "lewat" di sana menunjuk ke sini.

   Nama, keterangan, situs, dan poinnya juga dari database (backend/data/setelan.json).
   Yang di sini cuma yang dipakai aturan: butuh Vulkan, umur prosesor, dan jenis jalannya. */
import { SETELAN } from "./gudang.js";

const ATURAN = {
  native: { cara: "asli" }, proton: { cara: "proton", vk: true }, dwproton: { cara: "proton", vk: true },
  sober: { cara: "ganti", vk: true }, fortnite: { cara: "asli", vk: true, era: 4 }, blokir: { gagal: true }
};
export const jalurGame = id => ({ ...SETELAN[`lewat:${id}`], ...ATURAN[id] });

export const KATA_LANCAR = ["Di bawah syarat minimum", "Jalan, setelan rendah sampai sedang", "Harusnya lancar"];
export const KATA_TERGANTUNG = "Tergantung tipe grafisnya";
export const KATA_COBA = "Di bawah minimum, mungkin masih jalan di 720p setelan terendah";
