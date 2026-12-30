/* Form spek dan kebiasaan pakai: tombol pilihan, slider, dan daftar game. */
import { cariDataGame } from "../data/gudang.js";
import { LEWAT } from "../data/jalur-game.js";
import { KATA, LANGKAH_DISK, PILIHAN } from "../data/pertanyaan.js";
import { kabari, keadaan } from "../keadaan.js";
import { tulisDisk } from "../util.js";
import { $ } from "./dom.js";

const tombol = (grup, v, o) => `<div class="d-grid"><input class="btn-check" type="radio" name="${grup}" id="${grup}-${v}" value="${v}">
  <label class="pil" for="${grup}-${v}">${o.t}${o.k ? `<small>${o.k}</small>` : ""}</label></div>`;
const geser = (grup, v, t, ket = "", min = 0) => `<div class="geser"><label for="${grup}-${v}">${t}${ket ? `<small>${ket}</small>` : ""}</label><output for="${grup}-${v}"></output>
  <input type="range" id="${grup}-${v}" min="${min}" max="3" step="1" data-peta="${grup}" data-id="${v}">${min ? `<button type="button" class="buang" data-buang="${v}" aria-label="Hapus ${t}">Hapus</button>` : ""}</div>`;
/* Tulis arti angkanya di samping slider dan warnai jalurnya */
function warnai(el) {
  const kata = el.id === "disk" ? tulisDisk(LANGKAH_DISK[el.value]) : KATA[el.dataset.peta][el.value];
  el.style.setProperty("--isi", (el.value - el.min) / (el.max - el.min));
  el.setAttribute("aria-valuetext", kata);
  const o = el.parentNode.querySelector("output");
  o.textContent = kata;
  o.classList.toggle("kosong", el.id !== "disk" && el.value === "0");
}
export function buatForm() {
  document.querySelectorAll("[data-grup]").forEach(el => {
    const g = el.dataset.grup, { tipe, opsi } = PILIHAN[g];
    el.innerHTML = opsi.map(o => tipe === "satu" ? tombol(g, o.v, o) : geser(g, o.v, o.t)).join("");
  });
  $("disk").max = LANGKAH_DISK.length - 1;
}
export function isiGame() {
  const j = keadaan.jawaban;
  const ada = Object.keys(j.game).map(cariDataGame).filter(Boolean);
  $("daftarGame").innerHTML = ada.length ? ada.map(g => geser("game", g.id, g.nama, LEWAT[g.lewat].singkat, 1)).join("")
    : "<p class=\"petunjuk mb-0\">Belum ada. Tambahkan supaya kelihatan game mana yang jalan di Linux dan mana yang nggak.</p>";
  $("daftarGame").querySelectorAll("input").forEach(el => { el.value = j.game[el.dataset.id]; warnai(el); });
}
export function isiForm() {
  const j = keadaan.jawaban;
  for (const g in PILIHAN) for (const o of PILIHAN[g].opsi) {
    const el = $(`${g}-${o.v}`);
    if (PILIHAN[g].tipe === "satu") el.checked = j[g] === o.v;
    else { el.value = j[g][o.v] || 0; warnai(el); }
  }
  $("disk").value = LANGKAH_DISK.indexOf(j.disk);
  warnai($("disk"));
  $("bit32").checked = j.saklar32;
  isiGame();
}
function bacaForm() {
  const j = keadaan.jawaban, gayaLama = j.gaya;
  for (const g in PILIHAN) if (PILIHAN[g].tipe === "satu") j[g] = PILIHAN[g].opsi.find(o => $(`${g}-${o.v}`).checked).v;
  document.querySelectorAll("[data-peta]").forEach(el => {
    if (+el.value) j[el.dataset.peta][el.dataset.id] = +el.value;
    else delete j[el.dataset.peta][el.dataset.id];
  });
  j.disk = LANGKAH_DISK[$("disk").value];
  j.saklar32 = $("bit32").checked;
  if (j.gaya !== gayaLama) keadaan.edisiPilihan = {};
}

export function pasangForm() {
  let antre = 0;   // slider bisa berubah puluhan kali per detik, gambar cukup sekali per frame
  $("form").addEventListener("input", e => {
    if (e.target.type === "range") warnai(e.target);
    bacaForm();
    cancelAnimationFrame(antre);
    antre = requestAnimationFrame(() => kabari());
  });
  $("form").addEventListener("submit", e => e.preventDefault());
  $("daftarGame").addEventListener("click", e => {
    const id = e.target.closest("[data-buang]")?.dataset.buang;
    if (!id) return;
    delete keadaan.jawaban.game[id];
    isiGame(); kabari();
    $("tambahGame").focus();
  });
}
