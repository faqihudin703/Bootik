/* Menyimpan jawaban di browser, dan memeriksa jawaban yang datang dari luar. */
import { GAME } from "../data/gudang.js";
import { GRAFIS, PINDAHAN } from "../data/grafis.js";
import { PILIHAN, langkahTerdekat } from "../data/pertanyaan.js";
import { PROSESOR, genDari } from "../data/prosesor.js";
import { keadaan } from "../keadaan.js";
import { bacaOS } from "../logika/os-kini.js";
import { isiBawaan } from "../logika/perangkat.js";

const KUNCI = "pasang-os-apa";

export function simpan() {
  try { localStorage.setItem(KUNCI, JSON.stringify(keadaan.jawaban)); } catch {}
}
export function muat() {
  try { terapkan(JSON.parse(localStorage.getItem(KUNCI))); } catch {}
}

const petaSah = (peta, sah) => Object.fromEntries(sah.filter(k => [1, 2, 3].includes(peta?.[k])).map(k => [k, peta[k]]));

/* Isi jawaban dari simpanan atau tautan. Semua nilai diperiksa dulu karena bisa diubah orang. */
export function terapkan(s) {
  const j = keadaan.jawaban;
  if (!s) return;
  const lama = Array.isArray(s.guna);   // simpanan sebelum ada slider
  for (const g in PILIHAN) {
    const sah = PILIHAN[g].opsi.map(o => o.v);
    if (PILIHAN[g].tipe === "satu") { if (sah.includes(s[g])) j[g] = s[g]; }
    else j[g] = petaSah(lama ? Object.fromEntries(s[g].map(v => [v, 3])) : s[g], sah);
  }
  j.game = petaSah(lama ? (s.wajib.includes("anticheat") ? { valorant: 3 } : {}) : s.game, GAME.map(g => g.id));
  if (s.disk > 0) j.disk = lama && s.disk === 128 ? 256 : langkahTerdekat(s.disk);
  if (PROSESOR[s.cpu]) { j.cpu = s.cpu; j.gen = PINDAHAN[s.cpu]?.[s.gen] || s.gen; j.gen = genDari(j).v; }
  const gpu = PINDAHAN.gpu[s.gpu] || s.gpu;
  j.gpu2 = GRAFIS[s.gpu2]?.pisah ? s.gpu2 : "";
  j.namaCpu = String(s.namaCpu || "").slice(0, 44);
  j.namaGpu = String(s.namaGpu || "").slice(0, 44);
  j.namaGpu2 = j.gpu2 ? String(s.namaGpu2 || "").slice(0, 44) : "";
  if (GRAFIS[gpu]?.pisah) {   // simpanan sebelum ada tempat untuk dua grafis
    [j.gpu2, j.namaGpu2] = [gpu, j.namaGpu];
    isiBawaan(j);
  } else if (GRAFIS[gpu]) j.gpu = gpu;
  j.saklar32 = s.saklar32 === true;
  j.osKini = s.osKini ? bacaOS(String(s.osKini.nama)) : null;
}
