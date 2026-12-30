/* Kelompok kartu grafis. Isinya dari database (backend/data/grafis.json).

   Satu mesin punya dua tempat: gpu (bawaan prosesor) dan gpu2 (kartu terpisah,
   boleh kosong). Yang menghubungkan prosesor ke bawaannya logika/igpu.js.

     grup, merek, t, k, s : kelompok di laci, merek, nama, contoh, sebutan
     kelas  : 0 game 2D, 1 ringan, 2 menengah, 3 modern
     vk     : Vulkan 1.3 "ya", "mungkin", "tidak", atau "ikut" prosesornya
     pisah  : kartu grafis terpisah
     core   : rentang generasi Intel Core yang memakainya
     driverLama : butuh driver NVIDIA versi lama
     pola   : cuma di kelompok yang ditambahkan belakangan (lihat logika/pola.js) */
import { GRAFIS } from "./gudang.js";

export { GRAFIS };

/* Pilihan dari versi web sebelumnya yang masih tersimpan di browser */
export const PINDAHAN = {
  core: { "1-3": "3", "4-5": "4", "6-7": "6", "8-10": "8" }, ultra: { semua: "1" },
  gpu: { uhd: "uhd6", iris: "irisxe", arc: "arcb", radeon: "radeong", rx: "rx6000", nvbaru: "gtx16", nvtengah: "gtx10" }
};
