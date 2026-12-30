/* "Simpan dan bagikan", dan membuka hasil dari tautan. Cuma ada kalau backend-nya jalan. */
import { TANGGAL_DATA } from "../data/gudang.js";
import { kabari, keadaan } from "../keadaan.js";
import { ambilData, ambilHasil, simpanHasil } from "../layanan/server.js";
import { muat, terapkan } from "../layanan/simpanan.js";
import { tulisTanggal } from "../util.js";
import { $ } from "./dom.js";

const tulisAsal = server => $("asalData").textContent = `Data ${server ? "dari database server" : "bawaan halaman ini"}, dicek ${tulisTanggal(TANGGAL_DATA)}.`;

export async function sambungServer() {
  tulisAsal(false);
  if (!await ambilData()) return;
  tulisAsal(true);
  $("bagi").hidden = false;
  const kode = location.hash.match(/^#h-([a-z0-9_]{8})$/)?.[1];
  if (!kode) { muat(); kabari({ form: true, simpan: false }); return; }
  try {
    terapkan(await ambilHasil(kode));
    keadaan.pesanGpu = ""; keadaan.edisiPilihan = {};
    kabari({ form: true, simpan: false });   // jangan menimpa jawaban milik pembuka tautan
    $("pesanBagi").textContent = "Ini hasil dari tautan yang dibagikan. Ubah speknya kalau mau coba punyamu.";
    $("hasil").scrollIntoView();
  } catch {
    kabari();
    $("pesanBagi").textContent = "Tautan hasil itu nggak ditemukan. Mungkin sudah lebih dari 180 hari.";
  }
}

async function bagikan() {
  let tautan;
  try { tautan = `${location.origin}${location.pathname}#h-${await simpanHasil(keadaan.jawaban)}`; }
  catch { $("pesanBagi").textContent = "Belum tersimpan. Cek apakah servernya masih jalan, lalu coba lagi."; return; }
  let tersalin = true;
  try { await navigator.clipboard.writeText(tautan); } catch { tersalin = false; }
  $("pesanBagi").innerHTML = `${tersalin ? "Tautannya sudah tersalin:" : "Salin tautan ini:"} <a href="${tautan}">${tautan}</a>`;
}

export function pasangBagikan() {
  $("bagi").addEventListener("click", bagikan);
}
