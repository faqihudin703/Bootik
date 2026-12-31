/* Sistem operasi yang sedang dipakai pengguna. */
import { OS_LIST } from "../data/gudang.js";

export function bacaOS(teks) {
  const t = teks.toLowerCase(), nama = teks.replace(/microsoft /i, "").replace(/["<>]/g, "").trim().slice(0, 50);
  const baru = OS_LIST.find(o => o.sebut && ` ${t} `.includes(` ${o.sebut.toLowerCase().replace(/ (gnu\/)?(linux|os)$/, "")} `));   // distro yang ditambahkan lewat usulan
  if (baru) return { jenis: "linux", sama: [baru.id], nama };
  const daftar = [
    [/windows 11/, "win11", ["win11"]], [/windows 10/, "win10", ["win10"]], [/windows (7|8|xp|vista)/, "winlama", []], [/windows/, "windows", []],
    [/\bmint\b/, "linux", ["mint"]], [/zorin/, "linux", ["zorin"]], [/ubuntu/, "linux", ["ubuntu", "ubuntuserver"]],
    [/bazzite/, "linux", ["bazzite"]], [/fedora/, "linux", ["fedora"]], [/\bmx\b/, "linux", ["mx"]], [/antix/, "linux", ["antix"]], [/debian/, "linux", ["debian"]],
    [/cachyos/, "linux", ["cachyos"]], [/arch linux/, "linux", ["arch"]], [/chrome ?os|\bcros\b/, "flex", ["flex"]],
    [/mac ?os|macintosh/, "mac", []], [/linux/, "linux", []]
  ];
  const d = daftar.find(([pola]) => pola.test(t));
  return d ? { jenis: d[1], sama: d[2], nama } : null;
}

/* Satu kalimat tentang OS sekarang dibanding rekomendasinya */
export function teksOS(kini, os) {
  if (!kini) return "";
  const catatan = OS_LIST.find(o => kini.sama[0] === o.id)?.kini;   // dari database
  if (kini.sama.includes(os.id)) return `Kamu sudah pakai ${kini.nama}. ${catatan ? `Nggak perlu ganti. ${catatan}` : "Nggak perlu ganti, cukup pastikan versinya masih dapat update."}`;
  if (catatan) return `Sekarang kamu pakai ${kini.nama}. ${catatan}`;
  if (kini.jenis === "winlama") return `Sekarang kamu pakai ${kini.nama}, yang sudah nggak dapat update keamanan. Pindah memang sebaiknya jangan ditunda.`;
  return `Sekarang kamu pakai ${kini.nama}. Kalau masih lancar dan nyaman, pindah itu pilihan, bukan keharusan.`;
}

/* Orang yang sedang pakai Linux jelas bukan "belum pernah" */
export function catatOS(j, os) {
  j.osKini = os;
  if (os.jenis === "linux" && j.level === 1) j.level = 2;
}
