/* Titik mulai halaman: menyambungkan semua bagian, lalu menggambar pertama kali.

   data      isi dan daftar pilihan, tanpa aturan
   logika    hitungan murni, nggak menyentuh halaman
   layanan   browser dan server
   tampilan  menggambar halaman dan menangkap klik

   Tiap lapis cuma boleh mengimpor lapis di atasnya di daftar ini. */
import { saatBerubah, kabari } from "./keadaan.js";
import { muat, simpan } from "./layanan/simpanan.js";
import { pasangBagikan, sambungServer } from "./tampilan/bagikan.js";
import { pasangContoh } from "./tampilan/contoh.js";
import { pasangDeteksi } from "./tampilan/deteksi.js";
import { $ } from "./tampilan/dom.js";
import { buatForm, isiForm, pasangForm } from "./tampilan/form.js";
import { pasangGame } from "./tampilan/game.js";
import { pasangHasil } from "./tampilan/hasil.js";
import { pasangLaci } from "./tampilan/laci.js";
import { gambarTombol } from "./tampilan/komputer.js";
import { pasangPeringkat } from "./tampilan/peringkat.js";
import { gambarSemua } from "./tampilan/semua.js";
import { pasangSistem, pilihSistem } from "./tampilan/sistem.js";
import { pasangTempel } from "./tampilan/tempel.js";

saatBerubah(({ form, simpan: ingat }) => {
  if (form) isiForm();
  gambarSemua();
  if (ingat) simpan();
});

buatForm();
gambarTombol();
pilihSistem("windows");
[pasangForm, pasangLaci, pasangDeteksi, pasangSistem, pasangTempel, pasangContoh, pasangHasil, pasangGame, pasangPeringkat, pasangBagikan].forEach(pasang => pasang());

// Belum disimpan dulu: jawaban lama bisa memakai seri prosesor yang baru dikenal setelah data server datang
muat();
kabari({ form: true, simpan: false });
sambungServer();

// Bar hasil di HP muncul selama form ada di layar
new IntersectionObserver(e => $("bar").classList.toggle("tampil", e[0].isIntersecting), { rootMargin: "-30% 0px -30% 0px" }).observe($("isi"));
