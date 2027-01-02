/* Form spek dan kebiasaan pakai: tombol pilihan, slider, serta daftar aplikasi dan game. */
import { APLIKASI, ringkasAplikasi } from "../data/aplikasi.js";
import { KEBIASAAN, cariDataGame } from "../data/gudang.js";
import { jalurGame } from "../data/jalur-game.js";
import { KATA, LANGKAH_DISK, LANGKAH_RAM, PILIHAN } from "../data/pertanyaan.js";
import { kabari, keadaan } from "../keadaan.js";
import { sudahDiisi } from "../logika/perangkat.js";
import { tulisDisk, tulisRam } from "../util.js";
import { $ } from "./dom.js";

/* Slider kapasitas. Nilainya nomor langkah, bukan GB. */
const UKURAN = { ram: { langkah: LANGKAH_RAM, tulis: tulisRam }, disk: { langkah: LANGKAH_DISK, tulis: tulisDisk } };

const tombol = (grup, v, o) => `<div class="d-grid"><input class="btn-check" type="radio" name="${grup}" id="${grup}-${v}" value="${v}">
  <label class="pil" for="${grup}-${v}">${o.t}${o.k ? `<small>${o.k}</small>` : ""}</label></div>`;
const geser = (grup, v, t, ket, kelas) => `<div class="geser ${kelas}"><label for="${grup}-${v}">${t}${ket ? `<small>${ket}</small>` : ""}</label><output for="${grup}-${v}"></output>
  <input type="range" id="${grup}-${v}" min="1" max="3" step="1" data-peta="${grup}" data-id="${v}"><button type="button" class="buang" data-buang="${v}" aria-label="Hapus ${t}">Hapus</button></div>`;
/* Tulis arti angkanya di samping slider dan warnai jalurnya */
function warnai(el) {
  const ukuran = UKURAN[el.id], kata = keadaan.jawaban.belum.includes(el.id) ? "Belum diketahui"
    : ukuran ? ukuran.tulis(ukuran.langkah[el.value]) : KATA[el.dataset.peta][el.value];
  el.style.setProperty("--isi", (el.value - el.min) / (el.max - el.min));
  el.setAttribute("aria-valuetext", kata);
  const o = el.parentNode.querySelector("output");
  o.textContent = kata;
}
export function buatForm() {
  document.querySelectorAll("[data-grup]").forEach(el => {
    const g = el.dataset.grup;
    el.innerHTML = PILIHAN[g].opsi.map(o => tombol(g, o.v, o)).join("");
  });
  for (const id in UKURAN) $(id).max = UKURAN[id].langkah.length - 1;
}

/* Kebiasaan, aplikasi, dan game: yang tampil cuma yang sudah ditambahkan lewat laci. Kuncinya nama kolom di jawaban. */
const DAFTAR = {
  guna: { kotak: "daftarKebiasaan", tambah: "tambahKebiasaan", cari: id => KEBIASAAN.find(k => k.id === id && k.tampil !== false), nama: k => k.nama, ket: k => k.ket,
    kosong: "Belum ada yang dipilih, jadi semua OS dinilai sama rata." },
  wajib: { kotak: "daftarAplikasi", tambah: "tambahAplikasi", cari: id => APLIKASI[id], nama: a => a.pilihan || a.nama, ket: ringkasAplikasi,
    kosong: "Belum ada yang ditambahkan." },
  game: { kotak: "daftarGame", tambah: "tambahGame", cari: cariDataGame, nama: g => g.nama, ket: g => jalurGame(g.lewat).singkat,
    kosong: "Belum ada. Tambahkan supaya kelihatan game mana yang jalan di Linux dan mana yang nggak." }
};
const sudahTampil = {};   // id yang sudah ada di layar, supaya cuma yang baru yang dianimasikan
export function isiDaftar(peta) {
  const d = DAFTAR[peta], isi = keadaan.jawaban[peta], ada = Object.keys(isi).filter(d.cari);
  $(d.kotak).innerHTML = ada.length ? ada.map(id => geser(peta, id, d.nama(d.cari(id)), d.ket(d.cari(id)), sudahTampil[peta] && !sudahTampil[peta].includes(id) ? "masuk" : "")).join("") : `<p class="petunjuk mb-0">${d.kosong}</p>`;
  sudahTampil[peta] = ada;
  $(d.kotak).querySelectorAll("input").forEach(el => { el.value = isi[el.dataset.id]; warnai(el); });
}
export function isiForm() {
  const j = keadaan.jawaban;
  for (const g in PILIHAN) {
    if (PILIHAN[g].tipe === "satu") for (const o of PILIHAN[g].opsi) $(`${g}-${o.v}`).checked = j[g] === o.v && !(g === "tipeDisk" && j.belum.includes("disk"));
  }
  for (const id in UKURAN) { $(id).value = UKURAN[id].langkah.indexOf(j[id]); warnai($(id)); }
  $("bit32").checked = j.saklar32;
  for (const peta in DAFTAR) isiDaftar(peta);
}
function bacaForm() {
  const j = keadaan.jawaban, gayaLama = j.gaya;
  for (const g in PILIHAN) if (PILIHAN[g].tipe === "satu") j[g] = PILIHAN[g].opsi.find(o => $(`${g}-${o.v}`).checked)?.v ?? j[g];
  document.querySelectorAll("[data-peta]").forEach(el => {
    j[el.dataset.peta][el.dataset.id] = +el.value;
  });
  for (const id in UKURAN) j[id] = UKURAN[id].langkah[$(id).value];
  j.saklar32 = $("bit32").checked;
  if (j.gaya !== gayaLama) keadaan.edisiPilihan = {};
}

export function pasangForm() {
  let antre = 0;   // slider bisa berubah puluhan kali per detik, gambar cukup sekali per frame
  $("form").addEventListener("input", e => {
    const isian = { ram: "ram", disk: "disk", tipeRam: "ram", tipeDisk: "disk" }[e.target.name || e.target.id];
    if (isian) { sudahDiisi(keadaan.jawaban, isian); warnai($(isian)); }
    if (e.target.id === "disk") $(`tipeDisk-${keadaan.jawaban.tipeDisk}`).checked = true;   // tombolnya ikut menyala lagi
    if (e.target.type === "range") warnai(e.target);
    bacaForm();
    cancelAnimationFrame(antre);
    antre = requestAnimationFrame(() => kabari());
  });
  $("form").addEventListener("submit", e => e.preventDefault());
  for (const peta in DAFTAR) $(DAFTAR[peta].kotak).addEventListener("click", e => {
    const id = e.target.closest("[data-buang]")?.dataset.buang;
    if (!id) return;
    delete keadaan.jawaban[peta][id];
    isiDaftar(peta); kabari();
    $(DAFTAR[peta].tambah).focus();
  });
}
