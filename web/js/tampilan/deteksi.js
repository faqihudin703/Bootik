/* Tombol "Baca dari perangkat ini". Browser nggak pernah menyebut nama prosesor,
   jadi yang masih mungkin ditawarkan sebagai tombol (lihat logika/kandidat.js). */
import { GRAFIS } from "../data/grafis.js";
import { LANGKAH_RAM, langkahTerdekat } from "../data/pertanyaan.js";
import { PROSESOR, genDari } from "../data/prosesor.js";
import { kabari, keadaan } from "../keadaan.js";
import { namaGpuBrowser, osBrowser, pastiLaptop, threadBrowser } from "../layanan/browser.js";
import { bacaCpu, bacaGpu, rapikanNamaCpu, rapikanNamaGpu } from "../logika/baca-nama.js";
import { kandidatCpu } from "../logika/kandidat.js";
import { catatOS } from "../logika/os-kini.js";
import { catatBacaan, cekKombinasi, isiBawaan, sudahDiisi } from "../logika/perangkat.js";
import { aman, tulisRam } from "../util.js";
import { $ } from "./dom.js";
import { pilihSistem } from "./sistem.js";

function pakaiCpu(nama) {
  const j = keadaan.jawaban;
  const c = bacaCpu(nama);
  [j.cpu, j.gen, j.namaCpu] = [c.cpu, c.gen, rapikanNamaCpu(nama)];
  keadaan.pesanGpu = isiBawaan(j);
  sudahDiisi(j, "cpu", j.gpu !== "tahu" && "gpu");
}
export function tampilKandidat(calon, thread) {
  $("kandidat").hidden = !calon.length;
  $("kandidat").innerHTML = calon.length ? `<p>Dari chip grafis dan ${thread} thread, prosesormu kemungkinan besar salah satu dari ini. Tekan yang benar:</p>
    <div class="d-flex flex-wrap gap-2">${calon.slice(0, 16).map(n => `<button type="button" class="contoh" data-cpu="${aman(n)}" aria-pressed="false">${aman(n)}</button>`).join("")}</div>` +
    (calon.length > 16 ? `<p class="mt-2 mb-0">Masih ada ${calon.length - 16} lagi. Kalau punyamu nggak ada, ketik tipenya di kotak Prosesor.</p>` : "") : "";
}

async function deteksi() {
  if (/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent)) {
    $("pesanDeteksi").textContent = "Kamu lagi buka dari HP. Buka halaman ini di komputer yang mau dipasangi, atau isi manual di bawah.";
    return;
  }
  const j = keadaan.jawaban, dapat = [];
  const os = await osBrowser();
  if (os) { catatOS(j, os); dapat.push(os.nama); }

  const ram = navigator.deviceMemory;            // cuma ada di Chrome, Edge, Opera, dan dibulatkan
  if (ram) {
    j.ram = langkahTerdekat(ram, LANGKAH_RAM);
    dapat.push(ram === 8 || ram >= 32 ? `RAM ${ram} GB atau lebih` : `RAM sekitar ${tulisRam(ram)}`);   // batas atasnya 8 di Chrome lama, 32 di yang baru
  }

  // Firefox menyamarkan tipenya. Di Hackintosh, "Radeon Pro Graphics" itu nama tempelan yang nggak menunjuk chip mana pun.
  const nama = namaGpuBrowser(), samar = /or similar/i.test(nama) || (os?.jenis === "mac" && /radeon pro graphics/i.test(nama));
  const g = samar ? null : bacaGpu(nama);
  let cekSeri = "";
  if (g) {
    const rapi = rapikanNamaGpu(nama);
    if (GRAFIS[g.gpu].pisah) [j.gpu2, j.namaGpu2] = [g.gpu, rapi];
    else [j.gpu, j.namaGpu, j.gpu2, j.namaGpu2] = [g.gpu, rapi, "", ""];   // browser cuma melihat yang sedang dipakai
    dapat.push(`grafis ${rapi}`);
    // Grafis bawaan memberi tahu merek prosesornya
    if (g.cpu && (!j.asli.includes("cpu") || !g.tebak || PROSESOR[j.cpu].merek !== PROSESOR[g.cpu].merek || cekKombinasi(j))) {
      j.cpu = g.cpu; j.gen = g.gen || (g.cpu === "core" ? "6" : ""); j.gen = genDari(j).v; j.namaCpu = "";
      dapat.push(`prosesor ${genDari(j).s} (dari tipe grafisnya)`);
    }
    if (g.tebak) cekSeri = " Seri prosesornya masih perkiraan.";
  }
  keadaan.pesanGpu = "";
  const thread = threadBrowser(), calon = g && thread ? kandidatCpu(nama, thread, await pastiLaptop()) : [];
  if (thread) dapat.push(`${thread} thread`);
  if (calon.length) {
    const c = bacaCpu(calon[0]);
    if (calon.length === 1) pakaiCpu(calon[0]);
    else [j.cpu, j.gen, j.namaCpu] = [c.cpu, c.gen, ""];
    const lama = dapat.findIndex(x => x.startsWith("prosesor "));
    if (lama >= 0) dapat.splice(lama, 1);
    cekSeri = calon.length === 1 ? ` Dari dua petunjuk itu, prosesormu hampir pasti ${j.namaCpu}.` : "";
  }
  catatBacaan(j, [(calon.length || g?.cpu) && "cpu", g && !GRAFIS[g.gpu].pisah && "gpu", ram && "ram"]);
  tampilKandidat(calon.length > 1 ? calon : [], thread);
  $("pesanDeteksi").textContent = (dapat.length ? `Kebaca: ${dapat.join(", ")}.${cekSeri}` : "Browsermu menyembunyikan spek perangkat.") +
    (os?.jenis === "mac" ? " Browser nggak bisa membedakan Mac asli dan Hackintosh. Jalankan perintah di \u201cIsi otomatis dengan tempel spek\u201d di bawah, dari situ ketahuan."
                         : " Buat disk dan tipe yang pasti, buka \u201cIsi otomatis dengan tempel spek\u201d di bawah.");
  pilihSistem(["linux", "mac"].includes(os?.jenis) ? os.jenis : "windows");
  $("tempel").open = true;
  kabari({ form: true });
}

export function pasangDeteksi() {
  $("deteksi").addEventListener("click", deteksi);
  $("kandidat").addEventListener("click", e => {
    const b = e.target.closest("[data-cpu]");
    if (!b) return;
    pakaiCpu(b.dataset.cpu);
    $("kandidat").querySelectorAll("[data-cpu]").forEach(x => x.setAttribute("aria-pressed", x === b));
    kabari();
  });
}
