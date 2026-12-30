/* Saran upgrade: hitung ulang dengan spek yang lebih baik. */
import { cariDataGame } from "../data/gudang.js";
import { LANGKAH_DISK } from "../data/pertanyaan.js";
import { kabari, keadaan } from "../keadaan.js";
import { diDesktop } from "../logika/bentuk.js";
import { nilaiGame } from "../logika/game.js";
import { lengkapi } from "../logika/perangkat.js";
import { hitung } from "../logika/skor.js";
import { namaPenuh, tulisDisk } from "../util.js";
import { $ } from "./dom.js";

export function gambarUpgrade(juara) {
  const j = keadaan.jawaban;
  const ide = [], x = lengkapi(j), game = x.game.map(cariDataGame);
  const ramGame = Math.max(8, ...game.map(g => g.ram || 0)), ramPerlu = ramGame > 12 ? 16 : ramGame > 8 ? 12 : 8;
  const ruang = juara.os.min.disk + game.reduce((n, g) => n + (g.disk || 0), 0);
  const diskPerlu = LANGKAH_DISK.find(d => d >= ruang);
  if (j.tipeDisk === "hdd") ide.push({ t: "Ganti HDD ke SSD", ubah: { tipeDisk: "ssd" } });
  if (j.ram < ramPerlu && !x.bit32) ide.push({ t: `RAM jadi ${ramPerlu} GB`, ubah: { ram: ramPerlu } });
  if (ide.length === 2) ide.push({ t: `SSD dan RAM ${ramPerlu} GB`, ubah: { tipeDisk: "ssd", ram: ramPerlu } });
  if (game.length && diskPerlu > j.disk) ide.push({ t: `Disk jadi ${tulisDisk(diskPerlu)}`, ubah: { disk: diskPerlu } });
  if (!ide.length) {
    const vga = game.some(g => nilaiGame(g, x).kurang.includes("kartu grafis"));
    $("upgrade").innerHTML = `<p class="mb-0">${x.bit32 ? "Mesin 32-bit susah ditingkatkan. Uangnya lebih kepakai buat komputer bekas yang 64-bit."
      : vga ? `RAM dan disknya sudah cukup. Yang kurang buat game pilihanmu kartu grafisnya, dan ${diDesktop(j) ? "di PC masih bisa diganti. Cek dulu daya PSU-nya." : "di laptop biasanya nggak bisa diganti."}`
      : "Speknya sudah cukup. Nggak perlu keluar uang dulu."}</p>`;
    return;
  }
  $("upgrade").innerHTML = "<p>Pilih buat lihat hasilnya. Pastikan komputermu memang bisa dibongkar.</p>" + ide.map((o, i) => {
    const h = hitung({ ...j, ...o.ubah }).lolos[0];
    const akibat = h.os.kunci === juara.os.kunci ? `Tetap ${namaPenuh(h.os)}, tapi lebih lega` : h.os.id === juara.os.id ? `Tetap ${h.os.nama}, dan bisa pakai ${h.os.namaDesktop}` : `Rekomendasinya jadi ${namaPenuh(h.os)}`;
    return `<button type="button" id="up-${i}"><strong>${o.t}</strong>${akibat}</button>`;
  }).join("");
  ide.forEach((o, i) => $(`up-${i}`).addEventListener("click", () => { Object.assign(j, o.ubah); kabari({ form: true }); $("hasil").scrollIntoView(); }));
}
