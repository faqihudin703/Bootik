/* Saran upgrade: hitung ulang dengan spek yang lebih baik. */
import { SETELAN, cariDataGame } from "../data/gudang.js";
import { LANGKAH_DISK, LANGKAH_RAM } from "../data/pertanyaan.js";
import { kabari, keadaan } from "../keadaan.js";
import { diDesktop } from "../logika/bentuk.js";
import { nilaiGame } from "../logika/game.js";
import { ddrMesin, namaRam, ramBisaJadi } from "../logika/memori-ram.js";
import { lengkapi } from "../logika/perangkat.js";
import { hitung } from "../logika/skor.js";
import { namaPenuh, tulisDisk } from "../util.js";
import { $ } from "./dom.js";

export function gambarUpgrade(juara) {
  const j = keadaan.jawaban;
  const ide = [], x = lengkapi(j), game = x.game.map(cariDataGame);
  const ramGame = Math.max(SETELAN.saranram[juara.os.khusus === "server" ? "server" : "biasa"], ...game.map(g => g.ram || 0));   // tanpa desktop, 4 GB sudah lega
  const ramPerlu = LANGKAH_RAM.find(n => n >= Math.min(ramGame, 64) && ![3, 6, 20, 24, 40].includes(n));
  const ruang = juara.os.min.disk + game.reduce((n, g) => n + (g.disk || 0), 0);
  const diskPerlu = LANGKAH_DISK.find(d => d >= ruang);
  if (j.tipeDisk === "hdd") ide.push({ t: "Ganti HDD ke SSD", ubah: { tipeDisk: "ssd" } });
  const kurangRam = j.ram < ramPerlu && !x.bit32, bisaRam = ramBisaJadi(j, ramPerlu), tipe = namaRam(j);
  const mentok = kurangRam && !bisaRam ? `RAM-nya masih kurang dari ${ramPerlu} GB, tapi ${j.tipeRam === "lp" ? "LPDDR menyatu di papan, jadi nggak bisa ditambah" : `${tipe} biasanya nggak bisa sampai segitu`}.` : "";
  const bekas = kurangRam && bisaRam && ddrMesin(j) <= 2 && ddrMesin(j) ? ` ${tipe} sudah nggak diproduksi, jadi carinya yang bekas.` : "";
  if (kurangRam && bisaRam) ide.push({ t: `RAM ${tipe} jadi ${ramPerlu} GB`.replace("  ", " "), ubah: { ram: ramPerlu } });
  if (ide.length === 2) ide.push({ t: `SSD dan RAM ${ramPerlu} GB`, ubah: { tipeDisk: "ssd", ram: ramPerlu } });
  if (game.length && diskPerlu > j.disk) ide.push({ t: `Disk jadi ${tulisDisk(diskPerlu)}`, ubah: { disk: diskPerlu } });
  if (!ide.length) {
    const vga = game.some(g => nilaiGame(g, x).kurang.includes("kartu grafis"));
    $("upgrade").innerHTML = `<p class="mb-0">${x.bit32 ? "Mesin 32-bit susah ditingkatkan. Uangnya lebih kepakai buat komputer bekas yang 64-bit."
      : vga ? `${mentok || "RAM dan disknya sudah cukup."} Yang kurang buat game pilihanmu kartu grafisnya, dan ${diDesktop(j) ? "di PC masih bisa diganti. Cek dulu daya PSU-nya." : "di laptop biasanya nggak bisa diganti."}`
      : mentok || "Speknya sudah cukup. Nggak perlu keluar uang dulu."}</p>`;
    return;
  }
  $("upgrade").innerHTML = `<p>Pilih buat lihat hasilnya. Pastikan komputermu memang bisa dibongkar.${bekas}${mentok ? ` ${mentok}` : ""}</p>` + ide.map((o, i) => {
    const h = hitung({ ...j, ...o.ubah }).lolos[0];
    const akibat = h.os.kunci === juara.os.kunci ? `Tetap ${namaPenuh(h.os)}, tapi lebih lega` : h.os.id === juara.os.id ? `Tetap ${h.os.nama}, ${h.os.khusus === "server" ? "" : "dan bisa pakai "}${h.os.namaDesktop}` : `Rekomendasinya jadi ${namaPenuh(h.os)}`;
    return `<button type="button" id="up-${i}"><strong>${o.t}</strong>${akibat}</button>`;
  }).join("");
  ide.forEach((o, i) => $(`up-${i}`).addEventListener("click", () => { Object.assign(j, o.ubah); kabari({ form: true }); $("hasil").scrollIntoView(); }));
}
