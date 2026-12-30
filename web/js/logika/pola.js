/* Mengenali seri yang ditambahkan lewat database, tanpa mengubah kode.

   Polanya ditulis seperti nama aslinya, dengan # untuk satu angka yang bebas:
   "ryzen # 11###" cocok dengan "AMD Ryzen 5 PRO 11650U". Seri bawaan nggak punya
   pola, karena dikenali aturan di baca-nama.js. */
import { GRAFIS } from "../data/grafis.js";
import { PROSESOR } from "../data/prosesor.js";

const sudah = new Map();
function cocok(pola, teks) {
  if (!sudah.has(pola)) sudah.set(pola, new RegExp(`(?<![a-z0-9])${pola.replace(/#/g, "\\d").replace(/[ -]+/g, "[ -]?")}(?!\\d)`));
  return sudah.get(pola).test(teks);
}

/* Teksnya sudah dirapikan dan berhuruf kecil. Kosong kalau bukan seri tambahan. */
export function seriCpu(teks) {
  const t = teks.replace(/ (pro|hx)(?= )/g, "");
  for (const cpu in PROSESOR) {
    const g = PROSESOR[cpu].gen.find(g => g.pola && cocok(g.pola, t));
    if (g) return { cpu, gen: g.v };
  }
}
export function seriGpu(teks) {
  const gpu = Object.keys(GRAFIS).find(id => GRAFIS[id].pola && cocok(GRAFIS[id].pola, teks));
  if (!gpu) return;
  return GRAFIS[gpu].pisah ? { gpu } : { gpu, ...pemilikGrafis(gpu), tebak: true };
}
/* Seri prosesor tambahan yang membawa grafis bawaan ini */
export function pemilikGrafis(gpu) {
  for (const cpu in PROSESOR) {
    const g = PROSESOR[cpu].gen.find(g => g.gpu === gpu);
    if (g) return { cpu, gen: g.v };
  }
}
