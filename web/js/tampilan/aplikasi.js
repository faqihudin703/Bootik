/* Jalan keluar tiap aplikasi yang dibutuhkan. */
import { CARA } from "../data/aplikasi.js";
import { kabari, keadaan } from "../keadaan.js";
import { lengkapi } from "../logika/perangkat.js";
import { hitung } from "../logika/skor.js";
import { namaPenuh } from "../util.js";
import { $ } from "./dom.js";

export function gambarAplikasi(juara) {
  const j = keadaan.jawaban;
  $("aplikasi").hidden = !juara.jalan.length && !juara.main.length;
  $("isiAplikasi").innerHTML = $("tawaran").textContent = "";
  $("judulAplikasi").textContent = `${[juara.jalan.length && "Aplikasi", juara.main.length && "Game"].filter(Boolean).join(" dan ").replace("dan Game", "dan game")} di ${namaPenuh(juara.os)}`;
  if (!juara.jalan.length) return;

  // Kalau sikapnya dilonggarkan dan hasilnya beda, tawarkan
  const longgar = j.sikap === "ganti" ? null : hitung({ ...j, sikap: "ganti" }).lolos[0];
  if (longgar && longgar.os.id !== juara.os.id) {
    $("tawaran").innerHTML = `Kalau pengganti boleh, rekomendasinya jadi ${namaPenuh(longgar.os)}. <button type="button" class="btn btn-link p-0" id="terimaPengganti">Pakai pengganti</button>`;
    $("terimaPengganti").addEventListener("click", () => { j.sikap = "ganti"; kabari({ form: true }); });
  }

  $("isiAplikasi").innerHTML = juara.jalan.map(a => {
    const kepala = `<h3>${a.app.nama}</h3>`;
    if (a.asli) return `<article>${kepala}<div class="jalur"><div class="rute ${a.berat ? "" : "pilih"}"><span class="cap">${a.berat ? "Berat" : "Jalan langsung"}</span>
      <div><p>${a.ringkas} ${a.berat ? a.app.asli.saran || "" : typeof a.app.asli.teks === "function" ? a.app.asli.teks(lengkapi(j)) : a.app.asli.teks}</p></div></div></div></article>`;
    const buka = a.daftar.filter(p => !p.alasan).sort((x, y) => (y === a.dipakai) - (x === a.dipakai));
    const tutup = a.daftar.filter(p => p.alasan);
    return `<article>${kepala}<div class="jalur">` + buka.map(p => `
      <div class="rute ${p === a.dipakai ? "pilih" : ""}">
        <span class="cap">${p === a.dipakai ? "Saran utama" : p.info ? "Sebelum pindah" : "Bisa juga"}</span>
        <div><strong>${p.nama}</strong> <small>${CARA[p.cara]}</small>
        <p>${p.teks}${p.ribet ? " Perlu sedikit terbiasa dengan Linux, minta bantuan teman kalau ragu." : ""}</p>
        <a href="${p.situs}" target="_blank" rel="noopener">Buka situsnya</a></div></div>`).join("") + "</div>" +
      (tutup.length ? `<h4>Belum cocok buat mesin ini</h4><ul class="tutup">${tutup.map(p => `<li><strong>${p.nama}</strong> <small>${CARA[p.cara]}</small><br>${p.alasan}</li>`).join("")}</ul>` : "") + "</article>";
  }).join("");
}
