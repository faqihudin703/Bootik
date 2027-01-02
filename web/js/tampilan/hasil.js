/* Bagian "Paling cocok buatmu": nama OS, alasannya, syaratnya, dan rincian skor. */
import { sumberDari } from "../data/gudang.js";
import { keadaan } from "../keadaan.js";
import { tulisRilis, tulisSyarat } from "../logika/edisi.js";
import { teksOS } from "../logika/os-kini.js";
import { hitung } from "../logika/skor.js";
import { angka, namaPenuh, tulisTanggal } from "../util.js";
import { $, li, salin } from "./dom.js";

/* Dari mana angka syaratnya, dan kapan terakhir dicek */
function tulisSumber(s) {
  if (!s) return "";
  const tautan = `<a href="${s.url}" target="_blank" rel="noopener">${s.nama}</a>`;
  if (s.status === "berubah") return `Di ${tautan} angkanya baru berubah jadi RAM ${angka(s.ramBaru)} GB dan disk ${angka(s.diskBaru)} GB, lagi dipastikan.`;
  return s.dicek ? `Dicek ${tulisTanggal(s.dicek)} di ${tautan}.` : `Angkanya belum bisa dicek otomatis, jadi pastikan di ${tautan}.`;
}

export function gambarHasil(juara, kompromi) {
  const os = juara.os;
  $("kompromi").hidden = !kompromi;
  const nama = $("namaJuara");
  if (nama.textContent !== namaPenuh(os)) {
    const pertama = !nama.textContent;
    nama.textContent = namaPenuh(os);
    nama.classList.remove("ganti-nama");
    if (!pertama) { void nama.offsetWidth; nama.classList.add("ganti-nama"); }   // paksa animasinya mulai lagi
  }
  $("barNama").textContent = namaPenuh(os);
  $("sipJuara").textContent = os.sip;
  const kurang = keadaan.jawaban.belum.map(f => ({ cpu: "prosesor", gpu: "grafis", ram: "RAM", disk: "disk" })[f]);
  $("sementara").textContent = kurang.length ? `Hasil sementara: ${kurang.join(", ")} belum diketahui, jadi dihitung dengan perkiraan yang umum. Isi di atas supaya pas.` : "";
  $("osKini").textContent = teksOS(keadaan.jawaban.osKini, os);
  $("plusJuara").innerHTML = li(juara.plus);
  $("minusJuara").innerHTML = li(juara.minus);
  const rilis = tulisRilis(os);
  $("rilisJuara").textContent = rilis;
  $("rilisJuara").hidden = $("rilisJuara").previousElementSibling.hidden = !rilis;
  $("syaratJuara").textContent = tulisSyarat(os);
  $("sumberJuara").innerHTML = tulisSumber(sumberDari(os));
  $("catatJuara").textContent = os.catat;
  $("unduh").href = os.situs;
  $("cobaJudul").textContent = os.live ? "Coba dulu tanpa memasang" : "Cek mesinmu sebelum memasang";
  $("cobaIsi").textContent = os.live
    ? `${os.nama} bisa jalan langsung dari flashdisk. Tes Wi-Fi, suara, dan touchpad, baru pasang kalau aman.`
    : os.jenis === "windows" ? "Pastikan lisensinya siap dan driver komputermu tersedia di situs pabriknya."
    : `Cari pengalaman orang yang memasang ${os.nama} di tipe komputermu, terutama soal Wi-Fi dan GPU.`;
  $("skorJuara").textContent = juara.skor;
  $("rincian").innerHTML = juara.rinci.map(r => `<li><span>${r.label}</span><b>${r.poin > 0 ? "+" : "\u2212"}${Math.abs(r.poin)}</b></li>`).join("");
}

export function pasangHasil() {
  $("salin").addEventListener("click", () => {
    const cadangan = hitung(keadaan.jawaban).lolos.slice(1, 3).map(h => namaPenuh(h.os)), { os, plus } = keadaan.hasil;
    const teks = `OS yang cocok buat komputerku: ${namaPenuh(os)}.\n${plus.join(" ")}` + (cadangan.length ? `\nCadangan: ${cadangan.join(", ")}.` : "");
    salin($("salin"), teks, () => "Gagal menyalin", 1800);
  });
}
