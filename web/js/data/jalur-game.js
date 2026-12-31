/* Cara sebuah game jalan di Linux. Daftar game-nya ada di database
   (backend/data/game.json), dan kolom "lewat" di sana menunjuk ke sini. */

export const LEWAT = {
  native:   { singkat: "Ada versi Linux", cara: "asli", nama: "Versi Linux", poin: 0, teks: "Langsung dipasang seperti biasa." },
  proton:   { singkat: "Lewat Proton", cara: "proton", nama: "Proton bawaan Steam", poin: -2, vk: true, teks: "Pasang lewat Steam. Kalau tombol Play belum muncul, pilih Proton di Properties, Compatibility." },
  dwproton: { singkat: "Lewat DW-Proton", cara: "proton", nama: "DW-Proton", poin: -6, vk: true, teks: "" },
  sober:    { singkat: "Lewat Sober", cara: "ganti", nama: "Sober", poin: -4, vk: true, situs: "https://sober.vinegarhq.org/", teks: "Dipasang dari Flathub." },
  fortnite: { singkat: "Beta di Linux", cara: "asli", nama: "Fortnite beta Linux", poin: -9, vk: true, era: 4, situs: "https://www.epicgames.com/help/en-US/c-44968506/c-0/a16548002", teks: "" },
  blokir:   { singkat: "Nggak jalan di Linux", gagal: true }
};

export const KATA_LANCAR = ["Di bawah syarat minimum", "Jalan, setelan rendah sampai sedang", "Harusnya lancar"];
export const KATA_TERGANTUNG = "Tergantung tipe grafisnya";
export const KATA_COBA = "Di bawah minimum, mungkin masih jalan di 720p setelan terendah";
