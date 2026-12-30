/* Mempersempit tipe prosesor dari petunjuk browser.

   Browser nggak pernah menyebut nama prosesor. Yang kelihatan cuma:
     - nama chip grafis, kadang dengan nomornya, misalnya (0x00001636)
     - jumlah thread (navigator.hardwareConcurrency), bukan jumlah core
   Nomor chip grafis AMD menunjuk ke satu keluarga prosesor, dan jumlah
   thread menyisakan beberapa tipe saja. Tipe pastinya dipilih pengguna. */
import { GRAFIS } from "../data/grafis.js";
import { CHIP_AMD, CHIP_INTEL, KANDIDAT_AMD, KANDIDAT_INTEL, KODE_MESA } from "../data/kandidat.js";
import { bacaCpu, bacaGpu, rapikan } from "./baca-nama.js";
import { grafisBawaan } from "./igpu.js";

/* Kembalikan nama prosesor yang masih mungkin. laptop: true kalau pasti laptop. */
export function kandidatCpu(renderer, thread, laptop = false) {
  const t = rapikan(renderer).toLowerCase(), nomor = t.match(/0x0*([0-9a-f]{4})\b/)?.[1];
  const urai = s => (s || "").split(" ").filter(Boolean).map(n => n.replace(/_/g, " "));
  let calon = [];
  if (/radeon|amd/.test(t)) {
    const kode = CHIP_AMD[nomor] || KODE_MESA.find(([p]) => p.test(t))?.[1] || [];
    calon = kode.flatMap(k => urai(KANDIDAT_AMD[k]?.[thread]));
    const angkaM = t.match(/\b(\d{3})m\b/)?.[1];          // "780M" menyaring lagi
    const vega = t.match(/\bvega (\d+)\b/)?.[1];           // begitu juga "Vega 8"
    if (vega) calon = calon.filter(n => bawaanDari(n)?.nama.endsWith(`Vega ${vega}`));
    if (angkaM && angkaM !== "610") calon = calon.filter(n => bawaanDari(n)?.nama.includes(angkaM));
  } else if (/intel/.test(t)) {
    const g = bacaGpu(renderer), angkaI = t.match(/(?:uhd|hd|plus|iris) graphics (\d{3,4})/)?.[1], gen = CHIP_INTEL.find(([p]) => p.test(nomor || ""))?.[1].split(" ");
    if (!g || GRAFIS[g.gpu].pisah || (!angkaI && !gen)) return [];
    calon = urai(KANDIDAT_INTEL[thread]).filter(n => {
      const c = bacaCpu(n), b = bawaanDari(n);
      return c && b && b.gpu !== "tanpa" && (angkaI ? b.nama.endsWith(` ${angkaI}`) : gen.includes(c.gen) && b.gpu === g.gpu);
    });
  }
  // Laptop jauh lebih umum, dan versi PRO sama saja isinya, jadi yang biasa ditaruh di depan
  const meja = n => /\d(g|ge|gt|x|x3d|k|ks|t|s)?$/i.test(n) && !/ai|\b\d{2,3}$/i.test(n);
  if (laptop) calon = calon.filter(n => !meja(n));
  return calon.sort((a, b) => meja(a) - meja(b) || / PRO /.test(a) - / PRO /.test(b));
}
function bawaanDari(nama) {
  const c = bacaCpu(nama);
  return c && grafisBawaan(c.cpu, c.gen, nama);
}
