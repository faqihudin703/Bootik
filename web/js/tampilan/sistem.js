/* Pilihan Windows atau Linux di kotak tempel, dan perintah yang disalin. */
import { PERINTAH } from "../data/perintah.js";
import { $, salin } from "./dom.js";

export function pilihSistem(s) {
  document.querySelectorAll("[data-sistem]").forEach(b => b.setAttribute("aria-pressed", b.dataset.sistem === s));
  $("perintah").textContent = PERINTAH[s];
  $("caraBuka").textContent = s === "windows"
    ? "Klik kanan tombol Start, buka Terminal atau Windows PowerShell, lalu tempel perintah ini dan tekan Enter."
    : "Buka terminal, tempel perintah ini, lalu tekan Enter.";
}

export function pasangSistem() {
  document.querySelectorAll("[data-sistem]").forEach(b => b.addEventListener("click", () => pilihSistem(b.dataset.sistem)));
  $("salinPerintah").addEventListener("click", () => salin($("salinPerintah"), $("perintah").textContent, () => {
    getSelection().selectAllChildren($("perintah"));
    return "Sudah diblok, salin manual";
  }, 2200));
}
