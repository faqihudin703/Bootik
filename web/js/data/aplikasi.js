/* Jalan keluar buat aplikasi wajib. Isinya dari database (backend/data/aplikasi.json).

   Tiap aplikasi punya syarat versi aslinya (dipakai kalau OS-nya
   Windows) dan daftar jalur (dipakai kalau OS-nya Linux/ChromeOS).

   cara  : "asli"  aplikasinya memang punya versi Linux
           "ganti" aplikasi pengganti yang jalan langsung di Linux
           "web"   lewat browser
           "wine"  aplikasi Windows lewat Wine
           "vm"    Windows asli yang jalan di dalam Linux
   ram   : RAM laptop (GB) yang realistis buat jalur itu
   poin  : pengurang skor kalau jalur ini yang dipakai
   gagal : jalur yang sudah diketahui nggak jalan, berikut alasannya
   teks  : {game} diganti game yang kuat, {vulkan} diganti kalimat dari kolom vulkan
   vulkanKurang : cuma ditawarkan kalau Vulkan grafisnya terbatas */
import { APLIKASI } from "./gudang.js";

export { APLIKASI };

/* Satu kalimat pendek soal nasib aplikasinya di Linux, untuk daftar pilihan */
export function ringkasAplikasi(a) {
  if (a.id === "khusus") return "Kalau aplikasimu belum ada di daftar ini";
  const jalan = a.jalur.filter(p => !p.gagal && !p.info), ganti = jalan.filter(p => p.cara === "ganti" || p.cara === "web").slice(0, 2).map(p => p.nama);
  return jalan.some(p => p.cara === "asli") ? "Ada versi Linux" : ganti.length ? `Pengganti: ${ganti.join(", ")}` : jalan.length ? CARA[jalan[0].cara] : "Belum ada jalan di Linux";
}

export const CARA = { asli: "Versi Linux resmi", ganti: "Pengganti", web: "Lewat browser", proton: "Lewat Proton", wine: "Lewat Wine", vm: "Windows di dalam Linux" };
