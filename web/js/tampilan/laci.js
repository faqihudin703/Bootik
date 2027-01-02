/* Laci pilihan: prosesor, grafis, kebiasaan, aplikasi, game, dan desktop. */
import { APLIKASI, ringkasAplikasi } from "../data/aplikasi.js";
import { GAME, KEBIASAAN } from "../data/gudang.js";
import { GRAFIS } from "../data/grafis.js";
import { jalurGame } from "../data/jalur-game.js";
import { PROSESOR } from "../data/prosesor.js";
import { kabari, keadaan } from "../keadaan.js";
import { bacaCpu, bacaGpu, rapikanNamaCpu, rapikanNamaGpu } from "../logika/baca-nama.js";
import { grafisBawaan } from "../logika/igpu.js";
import { isiBawaan, selaraskan, sudahDiisi } from "../logika/perangkat.js";
import { aman, awalBesar } from "../util.js";
import { $ } from "./dom.js";
import { isiDaftar } from "./form.js";

const barisLaci = (v, t, k, pilih, ekstra = "") => `<button type="button" class="baris" data-v="${v}" aria-pressed="${pilih}"><span><strong>${t}</strong>${k ? `<small>${k}</small>` : ""}</span>${ekstra}</button>`;
let mode = "";   // laci mana yang sedang dibuka
const BANYAK = { kebiasaan: "guna", aplikasi: "wajib", game: "game" };   // laci yang boleh pilih banyak, dan kolomnya di jawaban
const JUDUL = {
  cpu: ["Pilih prosesor", "Ketik tipenya, misalnya 5600H atau i5-8250U"],
  gpu: ["Grafis bawaan prosesor", "Ketik tipenya, misalnya UHD 620 atau Vega 8"],
  gpu2: ["Kartu grafis kedua", "Ketik tipenya, misalnya RTX 3050 atau RX 6500M"],
  kebiasaan: ["Tambah kebiasaan", "Cari kebiasaan"],
  aplikasi: ["Tambah aplikasi", "Ketik nama aplikasi"],
  game: ["Tambah game", "Ketik nama game"],
  edisi: ["Pilih tampilan desktop", ""]
};
function kelompokLaci() {
  const j = keadaan.jawaban;
  if (mode === "cpu") return Object.entries(PROSESOR).map(([id, o]) => ({ t: o.t, isi: o.gen.map(g => ({ v: `${id}|${g.v}`, t: g.t, k: g.k, pilih: j.cpu === id && j.gen === g.v })) }));
  const peta = new Map();
  if (mode === "kebiasaan") {
    for (const k of KEBIASAAN) {
      if (k.tampil === false) continue;
      if (!peta.has(k.grup)) peta.set(k.grup, []);
      peta.get(k.grup).push({ v: k.id, t: k.nama, k: k.ket, pilih: !!j.guna[k.id] });
    }
    return [...peta].map(([t, isi]) => ({ t, isi })).sort((a, b) => (a.t === "Lainnya") - (b.t === "Lainnya"));
  }
  if (mode === "aplikasi") {
    for (const a of Object.values(APLIKASI)) {
      const grup = a.grup || "Lainnya";
      if (!peta.has(grup)) peta.set(grup, []);
      peta.get(grup).push({ v: a.id, t: a.pilihan || a.nama, k: ringkasAplikasi(a), pilih: !!j.wajib[a.id] });
    }
    return [...peta].map(([t, isi]) => ({ t, isi })).sort((a, b) => (a.t === "Lainnya") - (b.t === "Lainnya"));
  }
  if (mode === "game") {
    for (const g of GAME) {
      if (!peta.has(g.grup)) peta.set(g.grup, []);
      peta.get(g.grup).push({ v: g.id, t: g.nama, k: jalurGame(g.lewat).singkat, pilih: !!j.game[g.id] });
    }
    return [...peta].map(([t, isi]) => ({ t, isi }));
  }
  const kedua = mode === "gpu2";
  if (kedua) peta.set("Nggak ada", [{ v: "", t: "Nggak ada", k: "Cuma pakai grafis bawaan", pilih: !j.gpu2 }]);
  for (const [id, g] of Object.entries(GRAFIS)) {
    if (!!g.pisah !== kedua) continue;
    if (!peta.has(g.grup)) peta.set(g.grup, []);
    peta.get(g.grup).push({ v: id, t: g.t, k: g.k, pilih: (kedua ? j.gpu2 : j.gpu) === id });
  }
  return [...peta].map(([t, isi]) => ({ t, isi }));
}
/* Tipe yang diketik langsung dikenali, sama seperti kotak tempel */
function temukan(kata) {
  if (BANYAK[mode] || !/\d/.test(kata)) return [];
  if (mode === "gpu" || mode === "gpu2") {
    const g = bacaGpu(kata), besar = x => /^ti$/i.test(x) ? "Ti" : x.toUpperCase();
    return g ? [{ v: g.gpu, nama: rapikanNamaGpu(kata).replace(/\b(rtx|gtx|rx|mx|uhd|hd|gt|ti|xt)(?=\b|\d)|(?<=\d)m\b/gi, besar), ket: `${GRAFIS[g.gpu].grup}, ${GRAFIS[g.gpu].t}` }] : [];
  }
  const jadi = (teks, tulis) => {
    const c = bacaCpu(teks);
    if (!c) return null;
    const nama = tulis || rapikanNamaCpu(teks), b = grafisBawaan(c.cpu, c.gen, nama);
    return { v: `${c.cpu}|${c.gen}`, nama, ket: `${PROSESOR[c.cpu].t}, ${PROSESOR[c.cpu].gen.find(g => g.v === c.gen).t}` +
      (b.gpu === "tahu" ? "" : b.gpu === "tanpa" ? ". Tanpa grafis bawaan" : `. Grafis ${b.nama || GRAFIS[b.gpu].t}`) };
  };
  // Nomor polos seperti 8250U bisa Intel atau AMD, jadi tawarkan keduanya
  if (/^\d{4,5}[a-z]\w{0,3}$/.test(kata)) {
    const besar = kata.toUpperCase(), lima = /^\d{5}/.test(kata), amd = /^\d+(x3d|x|xt|hs|ge)$/.test(kata);
    return [!lima && jadi(`ryzen 5 ${kata}`, `Ryzen ${besar}`), !amd && jadi(`i5-${kata}`, `Core i5-${besar}`)].filter(Boolean);
  }
  return [jadi(kata)].filter(Boolean);
}
function isiLaci() {
  if (mode === "edisi") {
    const h = keadaan.hasil;
    $("isiLaci").innerHTML = h.edisi.map(e => barisLaci(e.os.desktop, awalBesar(e.os.namaDesktop), (e.os.versi === "LTS" ? `${e.os.nama}. ` : "") + e.os.ketDesktop + (e.os.idle ? ` Sekitar ${e.os.idle.toLocaleString("id-ID")} MB RAM saat diam.` : ""), e.os.desktop === h.os.desktop, `<b>${e.skor}</b>`)).join("") +
      (h.edisiGugur.length ? `<ul class="edisi-gugur">${h.edisiGugur.map(e => `<li><strong>${awalBesar(e.os.namaDesktop)}</strong><br>${e.coret.join(" ")}</li>`).join("")}</ul>` : "");
    return;
  }
  const kata = $("cariLaci").value.trim().toLowerCase(), potong = kata.split(/\s+/).filter(Boolean);
  const temu = temukan(kata);
  const grup = kelompokLaci().map(g => ({ ...g, isi: g.isi.filter(b => potong.every(p => `${g.t} ${b.t} ${b.k}`.toLowerCase().includes(p))) })).filter(g => g.isi.length);
  const jumlah = { kebiasaan: KEBIASAAN.length, aplikasi: Object.keys(APLIKASI).length }[mode];   // daftar yang masih pendek nggak perlu dilipat
  $("isiLaci").innerHTML = temu.map(x => `<button type="button" class="baris temuan" data-v="${x.v}" data-nama="${aman(x.nama)}"><span><strong>Pakai ${aman(x.nama)}</strong><small>${x.ket}</small></span></button>`).join("") +
    grup.map(g => jumlah <= 16 ? `<h3 class="judul-grup">${g.t}</h3>${g.isi.map(b => barisLaci(b.v, b.t, b.k, b.pilih)).join("")}` : g.isi.length === 1 && g.t === g.isi[0].t ? barisLaci(g.isi[0].v, g.isi[0].t, g.isi[0].k, g.isi[0].pilih)
      : `<details ${kata || g.isi.some(b => b.pilih) ? "open" : ""}><summary>${g.t}</summary>${g.isi.map(b => barisLaci(b.v, b.t, b.k, b.pilih)).join("")}</details>`).join("") +
    (!grup.length && !temu.length ? `<p class="py-3 mb-0">${mode === "kebiasaan" ? "Kebiasaan itu belum ada di daftar. Pilih yang paling mendekati." : mode === "aplikasi" ? "Aplikasi itu belum ada di daftar. Pilih \u201cAplikasi khusus Windows lain\u201d, atau cek di <a href=\"https://appdb.winehq.org/\" target=\"_blank\" rel=\"noopener\">WineHQ</a>." : mode === "game" ? "Game itu belum ada di daftar. Cek langsung di <a href=\"https://www.protondb.com/\" target=\"_blank\" rel=\"noopener\">ProtonDB</a>." : "Tipe itu belum dikenali. Coba tulis lebih lengkap, atau hapus pencarian lalu pilih \u201cNggak tahu\u201d."}</p>` : "");
}
function bukaLaci(pilihan) {
  mode = pilihan;
  [$("judulLaci").textContent, $("labelCari").textContent] = JUDUL[mode];
  $("kotakCari").style.display = mode === "edisi" ? "none" : "";
  $("tutupLaci").textContent = BANYAK[mode] ? "Selesai" : "Tutup";
  $("cariLaci").value = "";
  isiLaci();
  bootstrap.Offcanvas.getOrCreateInstance($("laci")).show();
}

export function pasangLaci() {
  $("laci").addEventListener("shown.bs.offcanvas", () => {
    if (mode !== "edisi" && matchMedia("(pointer: fine)").matches) $("cariLaci").focus();
    else $("isiLaci").querySelector("[aria-pressed=true]")?.scrollIntoView({ block: "center" });
  });
  $("cariLaci").addEventListener("input", isiLaci);
  $("cariLaci").addEventListener("keydown", e => { if (e.key === "Enter") $("isiLaci").querySelector(".temuan, .baris")?.click(); });
  $("isiLaci").addEventListener("click", e => {
    const b = e.target.closest("[data-v]");
    if (!b) return;
    const j = keadaan.jawaban;
    if (BANYAK[mode]) {   // lacinya tetap terbuka
      const id = b.dataset.v, peta = BANYAK[mode], isi = j[peta];
      if (isi[id]) delete isi[id]; else isi[id] = 2;
      b.setAttribute("aria-pressed", !!isi[id]);
      isiDaftar(peta); kabari();
      return;
    }
    const nama = b.dataset.nama || "";
    if (mode === "cpu") { [j.cpu, j.gen] = b.dataset.v.split("|"); j.namaCpu = nama; keadaan.pesanGpu = isiBawaan(j); sudahDiisi(j, "cpu", j.gpu !== "tahu" && "gpu"); }
    if (mode === "gpu" || mode === "gpu2") {
      // Kartu terpisah selalu masuk tempat kedua, walau diketik di laci yang pertama
      if (!b.dataset.v || GRAFIS[b.dataset.v].pisah) { [j.gpu2, j.namaGpu2] = [b.dataset.v, nama]; keadaan.pesanGpu = ""; }
      else { [j.gpu, j.namaGpu] = [b.dataset.v, nama]; keadaan.pesanGpu = selaraskan(j); }
      sudahDiisi(j, "gpu", keadaan.pesanGpu && "cpu");
    }
    if (mode === "edisi") keadaan.edisiPilihan[keadaan.hasil.os.id] = b.dataset.v;
    bootstrap.Offcanvas.getOrCreateInstance($("laci")).hide();
    kabari();
  });
  const tombol = { kotakCpu: "cpu", kotakGpu: "gpu", kotakGpu2: "gpu2", kotakEdisi: "edisi", tambahKebiasaan: "kebiasaan", tambahAplikasi: "aplikasi", tambahGame: "game" };
  for (const id in tombol) $(id).addEventListener("click", () => bukaLaci(tombol[id]));
}
