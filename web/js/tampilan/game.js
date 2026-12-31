/* Kartu tiap game: jalan atau nggak, lancar atau nggak, dan syaratnya. */
import { KATA_COBA, KATA_LANCAR, KATA_TERGANTUNG } from "../data/jalur-game.js";
import { keadaan } from "../keadaan.js";
import { tulisSyaratGame } from "../logika/game.js";
import { hitung } from "../logika/skor.js";
import { namaPenuh } from "../util.js";
import { $ } from "./dom.js";

const CARA_DWPROTON = `<div class="cara-dw"><h3>Cara pasang DW-Proton</h3>
<p><a href="https://dawn.wine/dawn-winery/dwproton" target="_blank" rel="noopener">DW-Proton</a> adalah Proton buatan komunitas Dawn Winery yang khusus menambal game gacha.</p><ol>
<li>Pasang Steam dan <a href="https://flathub.org/apps/com.vysp3r.ProtonPlus" target="_blank" rel="noopener">ProtonPlus</a>. ProtonPlus tersedia di Flathub.</li>
<li>Buka ProtonPlus, pilih Steam, lalu pasang DW-Proton versi terbaru. Tutup dan buka lagi Steam.</li>
<li>Pasang game-nya dari Steam. Kalau nggak ada di Steam, unduh launcher Windows dari situs resminya, lalu masukkan lewat menu Games, Add a Non-Steam Game.</li>
<li>Klik kanan game-nya, buka Properties, Compatibility, lalu pilih dwproton.</li></ol>
<p>Kalau game-nya macet setelah update besar, perbarui DW-Proton dulu. Tambalannya biasanya menyusul dalam beberapa hari.</p></div>`;

function kartuGame(a) {
  const db = a.game.steam && ["proton", "dwproton"].includes(a.game.lewat) && !a.gagal && !a.asli;
  const tautan = a.dipakai?.situs ? [a.dipakai.situs, `Buka situs ${a.dipakai.nama}`] : db ? [`https://www.protondb.com/app/${a.game.steam}`, "Lihat pengalaman orang di ProtonDB"] : null;
  return `<div class="rute ${a.gagal ? "mati" : ""}"><span class="cap">${a.gagal ? "Nggak jalan" : a.asli ? "Jalan langsung" : a.dipakai.singkat}</span>
    <strong>${a.app.nama}</strong>
    ${a.gagal || a.nilai === null ? "" : `<p class="lancar l${a.coba || a.tergantung ? 1 : a.nilai}">${a.tergantung ? KATA_TERGANTUNG : a.kira ? "Kemungkinan berat" : a.coba ? KATA_COBA : KATA_LANCAR[a.nilai]}${a.kurang.length && !a.coba && !a.tergantung ? `: ${a.kurang.join(" dan ")}` : ""}</p>`}
    ${a.tergantung && !a.gagal ? "<p>Yang kencang di seri itu kuat, yang pelan nggak. Cari tipe prosesormu di laci prosesor supaya pasti.</p>" : ""}
    ${a.vram && !a.tergantung && !a.gagal ? `<p>${a.vram}</p>` : ""}
    ${a.game.catatSyarat && !a.gagal ? `<p>${a.game.catatSyarat}</p>` : ""}
    <p>${a.gagal ? a.alasan : a.teks}</p>
    ${tulisSyaratGame(a.game) ? `<details><summary>Syaratnya</summary><p><b>Minimum</b> ${tulisSyaratGame(a.game)}.</p>${a.game.saran && tulisSyaratGame(a.game.saran) ? `<p><b>Disarankan</b> ${tulisSyaratGame(a.game.saran)}.</p>` : ""}</details>` : ""}
    ${a.game.berubah && !a.asli ? "<p class=\"kurang\">Status anti-cheat-nya baru berubah. Cek dulu kabar terbarunya.</p>" : ""}
    ${tautan ? `<a href="${tautan[0]}" target="_blank" rel="noopener">${tautan[1]}</a>` : ""}</div>`;
}

export function gambarGame(asal) {
  // Kalau juaranya Windows, tawarkan juga nasib game-nya di Linux yang paling cocok
  const linux = asal.os.jenis === "windows" && asal.main.length ? hitung(keadaan.jawaban).lolos.find(h => h.os.jenis === "linux") : null;
  const juara = linux && keadaan.lihatLinux ? linux : asal;
  const pilihan = linux ? `<div class="d-flex flex-wrap gap-2 mt-3" role="group" aria-label="Lihat game di">${[asal, linux].map((h, i) =>
    `<button type="button" class="sistem" data-lihat="${i}" aria-pressed="${h === juara}">Di ${namaPenuh(h.os)}</button>`).join("")}</div>` : "";
  const pakaiDw = juara.main.some(a => a.dipakai && a.game.lewat === "dwproton");
  $("isiGame").innerHTML = !juara.main.length ? "" : (juara.jalan.length ? "<h3 class=\"sub\">Game</h3>" : "") + pilihan +
    `<div class="kisi">${juara.main.map(kartuGame).join("")}</div>` + (pakaiDw ? CARA_DWPROTON : "");
}

export function pasangGame() {
  $("isiGame").addEventListener("click", e => {
    const b = e.target.closest("[data-lihat]");
    if (!b) return;
    keadaan.lihatLinux = b.dataset.lihat === "1";
    gambarGame(keadaan.hasil);
    $("isiGame").querySelector(`[data-lihat="${b.dataset.lihat}"]`).focus();
  });
}
