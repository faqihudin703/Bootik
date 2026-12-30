/* Data OS, desktop, edisi, game, prosesor, grafis, dan sumbernya.

   Aslinya dari SQLite di backend. Kalau backend-nya nggak ada, dipakai salinan di
   statis.js. pasangData() mengganti semuanya sekaligus, dan modul yang mengimpornya
   langsung melihat isi yang baru. */
import statis from "./statis.js";

export let OS_LIST, DESKTOP, EDISI, GAME, SUMBER, TANGGAL_DATA, PROSESOR, GRAFIS;
export function pasangData(d) {
  ({ os: OS_LIST, desktop: DESKTOP, edisi: EDISI, game: GAME, sumber: SUMBER, dicek: TANGGAL_DATA, prosesor: PROSESOR, grafis: GRAFIS } = d);
}
pasangData(statis);

export const cariDataGame = id => GAME.find(g => g.id === id);
/* Halaman resmi tempat angka syaratnya diambil, kalau ada */
export const sumberDari = os => SUMBER[`${os.id}:${os.desktop}`] || (os.perkiraan ? null : SUMBER[os.id]);
