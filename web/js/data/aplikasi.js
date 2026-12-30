/* Jalan keluar buat aplikasi wajib.

   Tiap aplikasi punya syarat versi aslinya (dipakai kalau OS-nya
   Windows) dan daftar jalur (dipakai kalau OS-nya Linux/ChromeOS).

   cara  : "asli"  aplikasinya memang punya versi Linux
           "ganti" aplikasi pengganti yang jalan langsung di Linux
           "web"   lewat browser
           "wine"  aplikasi Windows lewat Wine
           "vm"    Windows asli yang jalan di dalam Linux
   ram   : RAM laptop (GB) yang realistis buat jalur itu
   poin  : pengurang skor kalau jalur ini yang dipakai
   gagal : jalur yang sudah diketahui nggak jalan, berikut alasannya */

export const CARA = { asli: "Versi Linux resmi", ganti: "Pengganti", web: "Lewat browser", proton: "Lewat Proton", wine: "Lewat Wine", vm: "Windows di dalam Linux" };

/* Kira-kira game apa yang kuat dijalankan */
function kelasGame(j) {
  return {
    0: "Grafismu pas buat game 2D dan game lawas, misalnya Undertale atau Terraria.",
    1: "Grafismu pas buat game ringan, misalnya Stardew Valley atau Hollow Knight.",
    2: "Grafismu sanggup game menengah di setting rendah sampai sedang, misalnya Dota 2 atau GTA V.",
    3: "Grafismu sanggup kebanyakan game modern, tergantung tipe persisnya."
  }[j.kelas] || "Isi tipe kartu grafismu buat tahu game apa yang kuat.";
}

/* WinBoat dan WinApps dipakai di beberapa aplikasi */
const jalurVM = (teks, asli) => ({
  cara: "vm", nama: "WinBoat atau WinApps", ram: 16, disk: 128, era: 3, level: 2, poin: -18, asli,
  situs: "https://www.winboat.app/", teks
});

export const APLIKASI = {
  steam: {
    nama: "Steam",
    asli: { ram: 4, era: 1, no32: true, teks: j => kelasGame(j) },
    jalur: [
      { cara: "asli", nama: "Steam untuk Linux", ram: 4, poin: 0, situs: "https://store.steampowered.com/about/",
        flex: "Steam di ChromeOS sudah dihentikan sejak 1 Januari 2026.",
        teks: j => ({
          ya: "Game Windows dijalankan lewat Proton yang sudah menyatu di Steam. ",
          mungkin: "Sebagian grafis seangkatan ini belum punya Vulkan 1.3 yang diminta Proton, jadi game Windows bisa gagal jalan. ",
          tidak: "Grafismu belum punya Vulkan 1.3 yang diminta Proton baru. Game yang punya versi Linux tetap bisa. "
        }[j.vulkan]) + kelasGame(j) },
      { cara: "ganti", nama: "Proton-Sarek", ram: 4, poin: -6, level: 2, hanya: j => j.vulkan !== "ya", situs: "https://github.com/pythonlover02/Proton-Sarek",
        teks: "Versi Proton buatan komunitas khusus GPU lama yang Vulkan-nya terbatas. Dipasang ke dalam Steam." },
      { cara: "web", nama: "Cek game-mu di ProtonDB", ram: 1, poin: -40, bit32: true, info: true, situs: "https://www.protondb.com/",
        teks: "Cari judul game-nya sebelum pindah. Platinum dan Gold aman, Borked berarti nggak jalan." }
    ]
  },
  office: {
    nama: "Microsoft Office",
    asli: { ram: 4, era: 1, teks: "Microsoft 365 desktop minta RAM 4 GB (2 GB untuk versi 32-bit).", saran: "LibreOffice juga ada versi Windows-nya dan jauh lebih enteng." },
    jalur: [
      { cara: "ganti", nama: "LibreOffice", ram: 1, bit32: true, poin: -4, situs: "https://www.libreoffice.org/",
        teks: "Paling enteng: disarankan RAM 512 MB. Bisa buka docx, xlsx, dan pptx, tapi tata letak yang rumit dan macro kadang geser." },
      { cara: "ganti", nama: "ONLYOFFICE", ram: 4, poin: -3, situs: "https://www.onlyoffice.com/desktop.aspx",
        teks: "Tampilannya paling mirip Office. Aplikasinya sendiri minta RAM 2 GB, jadi lebih enak kalau total RAM 4 GB." },
      { cara: "web", nama: "Office versi web", ram: 4, poin: -5, situs: "https://www.office.com/",
        teks: "Word, Excel, dan PowerPoint asli dari Microsoft di browser. Gratis, tapi butuh internet dan fiturnya dipangkas." },
      { cara: "wine", nama: "Office 2010 (32-bit)", ram: 2, bit32: true, level: 2, poin: -9, situs: "https://www.codeweavers.com/compatibility/crossover/microsoft-office-2010",
        teks: "Versi yang paling aman di Wine. Di CrossOver 26.3 nilainya \u201cRuns Well\u201d. Pakai prefix 32-bit. Dukungannya sudah habis, jadi jangan buka file dari orang yang nggak dikenal." },
      { cara: "wine", nama: "Office 2007", ram: 1, bit32: true, level: 2, poin: -11, situs: "https://www.codeweavers.com/compatibility/crossover/microsoft-office-2007",
        teks: "Cadangan yang lebih ringan dari 2010, dan nilainya juga \u201cRuns Well\u201d. Dukungannya juga sudah lama habis." },
      { cara: "wine", nama: "Office 2013 (32-bit)", ram: 2, bit32: true, level: 2, poin: -10, situs: "https://appdb.winehq.org/objectManager.php?sClass=version&iId=28170",
        teks: "Versi termuda yang masih enak di Wine, dengan nilai Silver sampai Gold di database WineHQ. Kalau layarnya hitam, ubah MaxVersionGL di registry Wine jadi 30002. Di CrossOver nilainya lebih rendah: \u201cLimited Functionality\u201d." },
      { cara: "wine", nama: "Office 2016 dan 365", gagal: "Hasilnya campur. Office 2016 kadang jalan di Wine, tapi di tes CrossOver 26.3 untuk Linux keduanya terpasang lalu nggak mau dibuka." },
      jalurVM("Buat Office terbaru yang asli. Ini menjalankan Windows penuh di belakang layar, jadi butuh virtualisasi KVM dan lisensi Windows.", true)
    ]
  },
  adobe: {
    nama: "Photoshop dan Illustrator",
    asli: { ram: 8, era: 3, no32: true, avx2: true, teks: "Photoshop terbaru minta RAM 8 GB dan prosesor dengan AVX2.", saran: "GIMP juga ada versi Windows-nya dan lebih enteng." },
    jalur: [
      { cara: "ganti", nama: "GIMP dan Inkscape", ram: 2, poin: -11, situs: "https://www.gimp.org/",
        teks: "GIMP buat foto, Inkscape buat vektor. Gratis dan jalan langsung di Linux, tapi menunya perlu dipelajari lagi." },
      { cara: "web", nama: "Photopea", ram: 4, poin: -10, situs: "https://www.photopea.com/",
        teks: "Mirip Photoshop di browser dan bisa buka PSD. File besar bakal berat kalau RAM-nya pas-pasan." },
      { cara: "wine", nama: "Photoshop CS6", ram: 4, level: 2, poin: -12, situs: "https://appdb.winehq.org/",
        teks: "Versi lama yang dikenal jalan baik di Wine. Perlu lisensi CS6 yang masih kamu punya." },
      { cara: "wine", nama: "Photoshop 2021", ram: 8, era: 3, level: 3, poin: -14, situs: "https://www.omgubuntu.co.uk/2026/01/adobe-creative-cloud-linux-wine-patches",
        teks: "Butuh Wine yang ditambal khusus. Pembuat tambalannya bilang lancar, tapi hasil pengguna lain campur-campur." },
      jalurVM("Bisa menjalankan versi terbaru, tapi tanpa akselerasi GPU, jadi terasa berat buat file besar.", false)
    ]
  },
  video: {
    nama: "Premiere dan After Effects",
    asli: { ram: 8, era: 3, no32: true, avx2: true, teks: "Premiere minta RAM minimal 8 GB, dan 16 GB kalau mau nyaman.", saran: "Kdenlive juga ada versi Windows-nya dan lebih enteng." },
    jalur: [
      { cara: "ganti", nama: "Kdenlive", ram: 4, poin: -10, situs: "https://kdenlive.org/",
        teks: "Editor video gratis yang cukup lengkap. Di RAM 4 GB pakai fitur proxy dan resolusi 720p." },
      { cara: "ganti", nama: "DaVinci Resolve", ram: 16, era: 3, gpu: true, poin: -8, situs: "https://www.blackmagicdesign.com/products/davinciresolve",
        teks: "Kelas profesional dan ada versi Linux. Versi gratisnya di Linux nggak bisa buka H.264, jadi videonya perlu dikonversi dulu." },
      { cara: "wine", nama: "Premiere dan After Effects", gagal: "Belum bisa diandalkan di Wine." }
    ]
  },
  cad: {
    nama: "AutoCAD dan SolidWorks",
    asli: { ram: 8, era: 3, no32: true, teks: "AutoCAD terbaru minta RAM 8 GB, SolidWorks lebih tinggi lagi.", saran: "LibreCAD juga ada versi Windows-nya dan sangat ringan buat 2D." },
    jalur: [
      { cara: "ganti", nama: "LibreCAD", ram: 2, poin: -14, situs: "https://librecad.org/",
        teks: "Ringan, khusus gambar 2D. Paling aman tukar file lewat DXF." },
      { cara: "ganti", nama: "FreeCAD", ram: 4, poin: -13, situs: "https://www.freecad.org/",
        teks: "Buat model 3D parametrik seperti SolidWorks. File SLDPRT nggak bisa dibuka langsung, minta versi STEP." },
      { cara: "ganti", nama: "BricsCAD", ram: 8, poin: -10, situs: "https://www.bricsys.com/",
        teks: "Paling dekat dengan AutoCAD, pakai DWG, dan ada versi Linux. Berbayar." },
      { cara: "web", nama: "Onshape", ram: 4, poin: -12, situs: "https://www.onshape.com/",
        teks: "CAD 3D di browser. Di paket gratis, desainmu bisa dilihat publik." },
      { cara: "wine", nama: "AutoCAD", gagal: "Beberapa versi lama bisa dipasang, tapi sering error dan crash." }
    ]
  },
  khusus: {
    nama: "Aplikasi khusus Windows",
    asli: { ram: 2, era: 1, teks: "Cek apakah aplikasinya masih mendukung versi Windows ini." },
    jalur: [
      { cara: "ganti", nama: "Cari padanannya", ram: 1, bit32: true, poin: -14, situs: "https://alternativeto.net/",
        teks: "Ketik nama aplikasimu di AlternativeTo, lalu saring platform Linux." },
      { cara: "wine", nama: "Cek dulu di WineHQ", ram: 2, bit32: true, level: 2, poin: -14, situs: "https://appdb.winehq.org/",
        teks: "Cari nama dan versinya. Nilai Platinum atau Gold biasanya aman, Garbage berarti jangan. Bottles bikin pemasangannya lebih gampang." },
      jalurVM("Pilihan terakhir buat aplikasi kantor atau kampus yang nggak jalan di Wine.", true)
    ]
  }
};
