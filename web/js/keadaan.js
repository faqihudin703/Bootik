/* Keadaan halaman yang dipakai bersama, dan cara mengabarkan perubahannya.

   Alurnya satu arah: tampilan mengubah keadaan, memanggil kabari(), lalu main.js
   menggambar ulang semuanya. Jadi tampilan yang satu nggak perlu mengenal yang lain. */
import { CONTOH } from "./data/pertanyaan.js";

export const keadaan = {
  jawaban: structuredClone(CONTOH.lama),
  hasil: null,          // OS yang sedang direkomendasikan, diisi tampilan/hasil.js
  edisiPilihan: {},     // desktop yang dipilih manual, per distro
  pesanGpu: "",         // keterangan di bawah kotak grafis
  semuaTampil: false,   // daftar pilihan lain dibuka semua
  lihatLinux: false     // kartu game memperlihatkan Linux walau juaranya Windows
};

const pendengar = [];
export const saatBerubah = f => pendengar.push(f);
/* form: isi ulang form juga, karena jawabannya berubah dari luar form.
   simpan: ingat jawabannya di browser ini. */
export function kabari({ form = false, simpan = true } = {}) {
  pendengar.forEach(f => f({ form, simpan }));
}
