/* Kotak "Isi otomatis dengan tempel spek". */
import { GRAFIS } from "../data/grafis.js";
import { teksOpsi } from "../data/pertanyaan.js";
import { genDari } from "../data/prosesor.js";
import { kabari, keadaan } from "../keadaan.js";
import { bacaSpek } from "../logika/baca-spek.js";
import { catatMemori, memoriGrafis, tulisMemori } from "../logika/memori-grafis.js";
import { catatOS } from "../logika/os-kini.js";
import { catatBacaan, selaraskan } from "../logika/perangkat.js";
import { tulisDisk, tulisRam } from "../util.js";
import { tampilKandidat } from "./deteksi.js";
import { $ } from "./dom.js";

function isiDariTeks() {
  const teks = $("teksSpek").value;
  if (!teks.trim()) { $("pesanTempel").textContent = ""; return; }
  const j = keadaan.jawaban, h = bacaSpek(teks), dapat = [], kurang = [];
  if (h.mac === "apple") {
    $("pesanTempel").textContent = "Ini Mac asli dengan chip Apple. Rekomendasi Bootik disusun buat PC, jadi speknya nggak kuisi.";
    return;
  }
  if (h.cpu) tampilKandidat([]);
  if (h.cpu) { j.cpu = h.cpu; j.gen = h.gen; j.namaCpu = h.namaCpu || ""; dapat.push(j.namaCpu || genDari(j).s + (h.tebakCpu ? " (perkiraan dari grafisnya)" : "")); } else if (!h.cpuAsing) kurang.push("prosesor");
  if (h.gpu || h.gpu2) {
    [j.gpu2, j.namaGpu2] = [h.gpu2 || "", h.namaGpu2 || ""];
    if (h.gpu) { j.gpu = h.gpu; j.namaGpu = h.namaGpu || ""; }
    if (h.gpu && h.gpu !== "tanpa") dapat.push((j.namaGpu || GRAFIS[h.gpu].s) + (h.gpuOtomatis ? " (dari tipe prosesornya)" : ""));
    if (h.gpu2) dapat.push(j.namaGpu2 || GRAFIS[h.gpu2].s);
  }
  if (!h.gpu2 && (!h.gpu || h.gpu === "tanpa")) kurang.push("kartu grafis");
  j.memori = h.memori ? catatMemori(j, h.memori) : null;
  if (memoriGrafis(j)) dapat.push(tulisMemori(j.memori));
  j.tipeRam = h.tipeRam || (h.ram ? "tahu" : j.tipeRam);
  if (h.ram) { j.ram = h.ram; dapat.push(`RAM ${tulisRam(h.ram)}${h.tipeRam ? ` ${teksOpsi("tipeRam", h.tipeRam)}` : ""}`); } else kurang.push("RAM");
  if (h.disk) j.disk = h.disk;
  if (h.tipeDisk) j.tipeDisk = h.tipeDisk;
  if (h.disk) dapat.push(`${h.tipeDisk ? h.tipeDisk.toUpperCase() : "disk"} ${tulisDisk(h.disk)}`);
  if (!h.disk) kurang.push("disk"); else if (!h.tipeDisk) kurang.push("jenis disk");
  if (h.os) { catatOS(j, h.os); dapat.push(h.os.nama); }
  const asing = h.cpuAsing && !h.cpu ? ` Prosesor ${h.cpuAsing} belum ada di daftar, jadi pilih sendiri yang paling mirip, atau pilih \u201cNggak tahu\u201d lalu tahunnya.` : "";
  if (!dapat.length && asing) { $("pesanTempel").textContent = asing.trim(); return; }
  if (!dapat.length) {
    $("pesanTempel").textContent = "Belum ada spek yang kebaca. Pastikan yang ditempel hasil perintahnya, bukan perintahnya, atau tulis seperti contoh.";
    return;
  }
  keadaan.pesanGpu = !h.cpu && h.gpu ? selaraskan(j) : "";
  catatBacaan(j, [(h.cpu || keadaan.pesanGpu) && "cpu", (h.gpu || h.gpu2) && "gpu", h.ram && "ram", h.disk && "disk"]);
  const catatanMac = { hackintosh: " Ini Hackintosh, jadi rekomendasinya berlaku seperti PC biasa.",
    intel: " Ini kemungkinan besar Mac asli, sedangkan rekomendasi Bootik disusun buat PC. Cek dulu dukungannya di Mac-mu." }[h.mac] || "";
  $("pesanTempel").textContent = `Sudah diisi: ${dapat.join(", ")}.` +
    (kurang.length ? ` Belum kebaca: ${kurang.join(", ")}. Isi manual di bawah.` : asing ? "" : " Tinggal pilih kebiasaan pakaimu.") + asing + catatanMac +
    (h.jumlahDisk > 1 ? " Ada lebih dari satu disk, jadi yang diambil SSD atau yang terbesar." : "");
  kabari({ form: true });
}

export function pasangTempel() {
  $("teksSpek").addEventListener("input", isiDariTeks);
}
