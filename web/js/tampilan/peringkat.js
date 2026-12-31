/* Pilihan lain yang masih cocok, dan OS yang dicoret beserta alasannya. */
import { kabari, keadaan } from "../keadaan.js";
import { namaPenuh } from "../util.js";
import { $, li } from "./dom.js";

let skorLama = {};
function edisiLain(h) {
  const lain = h.edisi.filter(e => e.os.desktop !== h.os.desktop), nama = lain.filter(e => e.os.khusus !== "server").map(e => e.os.namaDesktop);
  return (nama.length ? ` Tersedia juga dengan ${nama.join(", ")}.` : "") + (lain.length > nama.length ? " Bisa juga dipasang tanpa desktop buat server." : "");
}
export function gambarPeringkat(lolos, gugur) {
  const sisa = lolos.slice(1), tampil = keadaan.semuaTampil ? sisa : sisa.slice(0, 4);
  $("daftar").innerHTML = tampil.length ? tampil.map(h => `
    <div class="accordion-item"><h3 class="accordion-header">
      <button class="accordion-button collapsed" type="button" data-bs-toggle="collapse" data-bs-target="#d-${h.os.kunci}" aria-expanded="false" aria-controls="d-${h.os.kunci}">
        <span class="n">${h.os.nama}<small>${h.os.namaDesktop || h.os.versi}</small></span><span class="balok"><i data-os="${h.os.id}" style="width:${skorLama[h.os.id] ?? h.skor}%"></i></span><b>${h.skor}</b></button></h3>
      <div class="accordion-collapse collapse" id="d-${h.os.kunci}" data-bs-parent="#daftar"><div class="accordion-body pt-0">
        <p>${h.os.sip}${edisiLain(h)}</p><ul class="tanda plus">${li(h.plus)}</ul><ul class="tanda minus">${li([...h.minus, h.os.catat])}</ul>
        <a class="d-inline-block py-2 mt-2" href="${h.os.situs}" target="_blank" rel="noopener">Situs resmi ${h.os.nama}</a></div></div></div>`).join("")
    : "<p>Cuma satu yang lolos di spek ini.</p>";
  void $("daftar").offsetWidth;   // baloknya mulai dari skor sebelumnya, lalu bergerak ke yang baru
  const baru = Object.fromEntries(lolos.map(h => [h.os.id, h.skor]));
  $("daftar").querySelectorAll("[data-os]").forEach(el => el.style.width = `${baru[el.dataset.os]}%`);
  skorLama = baru;
  $("semua").hidden = sisa.length <= 4;
  $("semua").textContent = keadaan.semuaTampil ? "Tampilkan sedikit" : `Tampilkan ${sisa.length - 4} lagi`;
  $("gugur").innerHTML = gugur.length
    ? gugur.map(h => `<li><s>${h.os.desktop ? h.os.nama : namaPenuh(h.os)}</s>${h.coret.join(" ")}</li>`).join("")
    : `<li class="kosong">Nggak ada. Mesinmu sanggup semuanya.</li>`;
}

export function pasangPeringkat() {
  $("semua").addEventListener("click", () => { keadaan.semuaTampil = !keadaan.semuaTampil; kabari(); });
}
