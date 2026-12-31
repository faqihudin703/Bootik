/* Prosesor per keluarga dan seri. Isinya dari database (backend/data/prosesor.json).

   Tiap keluarga: t nama, merek, gen daftar serinya. Tiap seri:
     v, t, k, s : kunci, nama, contoh, sebutan
     era    : 1 sebelum 2010, 2 2010–2012, 3 2013–2017, 4 2018 ke atas
              (era 4 = masuk daftar resmi Windows 11)
     tenaga : 0 lemah, 1 cukup, 2 kuat
     avx2   : instruksi yang diminta Photoshop baru dan dipakai CachyOS
     vk     : dukungan Vulkan 1.3 grafis BAWAAN prosesor itu
     baru   : lebih aman dengan distro yang kernel-nya baru
     ddr    : tipe RAM yang didukung, misalnya [4, 5]
     bit32  : nggak bisa menjalankan sistem 64-bit
     pola, gpu : cuma di seri yang ditambahkan belakangan. Bentuk namanya
                 (lihat logika/pola.js) dan grafis bawaannya */
import { PROSESOR } from "./gudang.js";

export { PROSESOR };
export const genDari = j => PROSESOR[j.cpu].gen.find(g => g.v === j.gen) || PROSESOR[j.cpu].gen[0];
