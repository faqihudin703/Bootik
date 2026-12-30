/* Tombol "Atau mulai dari contoh". */
import { CONTOH } from "../data/pertanyaan.js";
import { kabari, keadaan } from "../keadaan.js";
import { tampilKandidat } from "./deteksi.js";

export function pasangContoh() {
  document.querySelectorAll("[data-contoh]").forEach(b => b.addEventListener("click", () => {
    keadaan.jawaban = structuredClone(CONTOH[b.dataset.contoh]);
    keadaan.pesanGpu = ""; keadaan.edisiPilihan = {};
    tampilKandidat([]);
    kabari({ form: true });
  }));
}
