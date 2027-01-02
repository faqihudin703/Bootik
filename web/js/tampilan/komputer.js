/* Gambar komputer di atas: laptop atau PC sesuai prosesornya, layar yang memperlihatkan OS, dan stiker spek. */
import { GRAFIS } from "../data/grafis.js";
import { teksOpsi } from "../data/pertanyaan.js";
import { genDari } from "../data/prosesor.js";
import { keadaan } from "../keadaan.js";
import { diDesktop } from "../logika/bentuk.js";
import { wallpaper } from "../logika/warna.js";
import { aman, namaPenuh, tulisDisk, tulisRam } from "../util.js";
import { $ } from "./dom.js";

export function gambarTombol() {
  let s = "";
  for (let b = 0; b < 4; b++) {
    const kiri = 76 - b * 5, lebar = (640 - kiri * 2) / 13, y = 373 + b * 22;
    for (let k = 0; k < 13; k++) {
      if (b === 3 && k > 3 && k < 9) continue;
      s += `<rect x="${kiri + k * lebar + 2}" y="${y}" width="${lebar - 4}" height="17" rx="4"/>`;
    }
    if (b === 3) s += `<rect x="${kiri + 4 * lebar + 2}" y="${y}" width="${lebar * 5 - 4}" height="17" rx="4"/>`;
  }
  $("tombol").innerHTML = s;

  s = "";
  for (let b = 0; b < 4; b++) for (let k = 0; k < 11; k++) {
    if (b === 3 && k > 2 && k < 8) continue;
    s += `<rect x="${22 + k * 26.4}" y="${442 + b * 25}" width="21" height="19" rx="4"/>`;
  }
  $("tombolPc").innerHTML = s + `<rect x="101.2" y="517" width="126.6" height="19" rx="4"/>`;
}

/* Layar dan stikernya sama, cuma dipindah: di laptop menempel di badannya, di PC jadi monitor dan stiker casing */
export function gambarBentuk() {
  const pc = diDesktop(keadaan.jawaban);
  $("badanLaptop").style.display = pc ? "none" : "";
  $("badanPc").style.display = pc ? "" : "none";
  $("monitor").setAttribute("transform", pc ? "translate(-24 24) scale(.725)" : "");
  $("stiker").setAttribute("transform", pc ? "translate(403 -52) rotate(-2 130 510) scale(.95)" : "rotate(-3 130 510)");
}

let juaraLama = "", layarLama = "";
export function gambarLayar(os) {
  const L = os.layar, X = 60, Y = 20, W = 520, H = 312;
  const warna = L.gelap ? "#1d2b31" : "#fff", bar = L.gelap ? "#fff" : "#1d2b31";
  const ikon = (x, y, n, dx, dy) => Array.from({ length: n }, (_, i) =>
    `<rect x="${x + i * dx}" y="${y + i * dy}" width="18" height="18" rx="5" fill="${i ? (L.gelap ? L.b : "#fff") : "#ddb27d"}"/>`).join("");
  const ukuran = Math.min(66, Math.floor(860 / os.nama.length));
  let isi;
  if (L.bar === "terminal") {
    isi = `<g font-family="ui-monospace, Consolas, monospace" font-size="22" fill="#a9c9ae">
      <text x="${X + 30}" y="${Y + 58}">$ sudo pasang</text><text x="${X + 30}" y="${Y + 250}">$ <tspan fill="#fff">_</tspan></text></g>`;
  } else {
    isi = `<path d="M${X} 250Q180 170 320 240T${X + W} 190V${Y + H}H${X}Z" fill="${L.a}"/><path d="M${X} 300Q220 230 400 290T${X + W} 260V${Y + H}H${X}Z" fill="${L.b}"/>`;
    if (L.bar === "bawah") isi += `<rect x="${X}" y="${Y + H - 32}" width="${W}" height="32" fill="${bar}"/>` + ikon(X + 10, Y + H - 25, 4, 28, 0);
    if (L.bar === "tengah") isi += `<rect x="${X}" y="${Y + H - 32}" width="${W}" height="32" fill="${bar}"/>` + ikon(X + W / 2 - 66, Y + H - 25, 5, 28, 0);
    if (L.bar === "kiri") isi += `<rect x="${X}" y="${Y}" width="36" height="${H}" fill="${bar}"/>` + ikon(X + 9, Y + 12, 5, 0, 30);
    if (L.bar === "dua") isi += `<rect x="${X}" y="${Y}" width="${W}" height="24" fill="${bar}"/><rect x="${X}" y="${Y + H - 24}" width="${W}" height="24" fill="${bar}"/>` + ikon(X + 10, Y + 3, 3, 26, 0);
    if (L.bar === "ubin") isi += [[14, 14, 250, 284], [276, 14, 230, 136], [276, 162, 230, 136]].map(([x, y, w, h], i) => `<rect x="${X + x}" y="${Y + y}" width="${w}" height="${h}" rx="8" fill="${bar}" fill-opacity=".55" stroke="${i ? L.b : "#ddb27d"}" stroke-width="4"/>`).join("");
    if (L.bar === "atas") isi += `<rect x="${X}" y="${Y}" width="${W}" height="24" fill="${bar}"/>` + ikon(X + W / 2 - 58, Y + H - 34, 4, 32, 0);
  }
  const berganti = juaraLama && juaraLama !== os.kunci;
  const baru = `<rect x="${X}" y="${Y}" width="${W}" height="${H}" fill="${L.bg}"/>${isi}
    <text x="${X + W / 2 + (L.bar === "kiri" ? 18 : 0)}" y="${Y + 142}" text-anchor="middle" font-size="${ukuran}" font-weight="700" fill="${warna}">${os.nama}</text>
    <text x="${X + W / 2 + (L.bar === "kiri" ? 18 : 0)}" y="${Y + 188}" text-anchor="middle" font-size="34" font-weight="500" fill="${warna}">${os.namaDesktop || os.versi}</text>`;
  $("judulKomputer").textContent = `Komputer yang menampilkan ${namaPenuh(os)}`;
  if (juaraLama === os.kunci && baru === layarLama) return;   // jangan mengulang animasi yang sedang jalan
  // Layar yang lama tetap di bawah, jadi yang baru muncul di atasnya tanpa kedip
  $("layar").innerHTML = `<clipPath id="k"><rect x="${X}" y="${Y}" width="${W}" height="${H}" rx="8"/></clipPath>
    <g clip-path="url(#k)">${berganti ? `<g>${layarLama}</g>` : ""}<g class="${berganti ? "nyala" : ""}">${baru}</g></g>`;
  const [langit, belakang, depan] = wallpaper(L).map(w => `rgb(${w.join(" ")})`), akar = document.documentElement.style;
  akar.setProperty("--wp", langit); akar.setProperty("--wp-a", belakang); akar.setProperty("--wp-b", depan);
  juaraLama = os.kunci; layarLama = baru;
}

export function gambarStiker() {
  const j = keadaan.jawaban;
  const atau = (f, teks, isi) => j.belum.includes(f) ? `${teks} belum diketahui` : isi;
  const baris = [
    atau("ram", "RAM", `RAM ${tulisRam(j.ram)}${j.tipeRam === "tahu" ? "" : ` ${teksOpsi("tipeRam", j.tipeRam)}`}`),
    atau("cpu", "CPU", (j.namaCpu || genDari(j).s).replace(/^(AMD|Intel) (?=\w+ )/, "")),
    atau("disk", "Disk", `${j.tipeDisk.toUpperCase()} ${tulisDisk(j.disk)}`),
    atau("gpu", "Grafis", (j.gpu2 ? j.namaGpu2 || GRAFIS[j.gpu2].s : j.namaGpu || GRAFIS[j.gpu].s).replace(/^(AMD|NVIDIA) (?=\w+ )|GeForce | Laptop GPU| Graphics(?= )/g, ""))
  ];
  $("stiker").innerHTML = `<rect x="34" y="470" width="194" height="98" rx="6" fill="#fff"/><rect x="34" y="470" width="10" height="98" fill="#ddb27d"/>` +
    baris.map((t, i) => `<text x="54" y="${492 + i * 23}" font-size="${Math.min(20, 330 / t.length)}" font-weight="${i ? 500 : 700}" fill="#1d2b31">${aman(t)}</text>`).join("");
}
