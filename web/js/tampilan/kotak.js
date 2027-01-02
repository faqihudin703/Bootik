/* Kotak prosesor, grafis, dan desktop yang membuka laci.
   Kalau namanya diketahui (dari tempelan atau pencarian), nama itu yang tampil. */
import { GRAFIS } from "../data/grafis.js";
import { PROSESOR, genDari } from "../data/prosesor.js";
import { keadaan } from "../keadaan.js";
import { memoriGrafis, tulisMemori } from "../logika/memori-grafis.js";
import { infoRam } from "../logika/memori-ram.js";
import { cekKombinasi } from "../logika/perangkat.js";
import { awalBesar } from "../util.js";
import { $ } from "./dom.js";

export function gambarKotak(juara) {
  const j = keadaan.jawaban;
  const c = genDari(j), g = GRAFIS[j.gpu];
  $("tampilCpu").textContent = j.namaCpu || (j.cpu === "tahu" ? "Nggak tahu" : c.s);
  $("subCpu").textContent = j.cpu === "tahu" ? `Komputer keluaran ${c.s}` : j.namaCpu ? `${PROSESOR[j.cpu].t}, ${c.t}` : `Misalnya ${c.k}`;
  $("tampilGpu").textContent = j.namaGpu || g.t;
  $("subGpu").textContent = j.namaGpu ? (j.gpu === "tahu" ? "" : j.gpu === "radeong" && /Vega/.test(j.namaGpu) ? "Di sistem tertulis \u201cAMD Radeon Graphics\u201d" : g.grup) : g.k;
  if (memoriGrafis(j)) $("subGpu").textContent = tulisMemori(j.memori);
  const belum = f => j.belum.includes(f);
  if (belum("cpu")) { $("tampilCpu").textContent = "Belum diketahui"; $("subCpu").textContent = `Sementara dianggap keluaran ${c.s}`; }
  if (belum("gpu")) { $("tampilGpu").textContent = "Belum diketahui"; $("subGpu").textContent = "Pilih sendiri, atau tempel spek di atas"; }
  const g2 = GRAFIS[j.gpu2], perlu = j.gpu === "tanpa" && !g2;
  $("labelGpu2").textContent = j.gpu === "tanpa" ? "Kartu grafis" : "Kartu grafis kedua";
  $("tampilGpu2").textContent = g2 ? j.namaGpu2 || g2.t : perlu ? "Belum diisi" : belum("gpu") ? "Belum diketahui" : "Nggak ada";
  $("subGpu2").textContent = g2 ? (j.namaGpu2 ? `${g2.grup}, ${g2.t}` : g2.k) : perlu ? "Prosesormu nggak punya grafis bawaan" : "Opsional, misalnya GTX 1650 atau RX 6500M";
  $("gantiGpu2").textContent = g2 ? "Ganti" : "Tambah";
  $("kotakGpu2").classList.toggle("opsional", !g2 && !perlu);
  $("kotakGpu2").classList.toggle("perlu", perlu);
  const os = juara.os, n = juara.edisi.length + juara.edisiGugur.length;
  $("kotakEdisi").style.display = os.desktop ? "" : "none";
  $("kotakEdisi").disabled = n < 2;
  $("tampilEdisi").textContent = awalBesar(os.namaDesktop || "");
  $("subEdisi").textContent = os.ketDesktop || "";
  $("gantiEdisi").textContent = `${n} pilihan`;

  $("kotak32").style.display = j.cpu === "tahu" && j.gen === "1" ? "" : "none";
  $("infoCpu").textContent = belum("cpu") ? "" : genDari(j).catat || "";
  $("infoGpu").textContent = belum("gpu") ? "" : keadaan.pesanGpu || cekKombinasi(j);
  $("infoRam").textContent = belum("cpu") || belum("ram") ? "" : infoRam(j);
  $("kotakSikap").style.display = Object.keys(j.wajib).some(w => w !== "steam") ? "" : "none";
}
