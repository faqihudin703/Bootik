/* Sambungan ke backend Rust. Backend boleh nggak ada: halaman tetap jalan dengan
   salinan data di data/statis.js, cuma tanpa "Simpan dan bagikan". */
import { pasangData } from "../data/gudang.js";

async function tanya(alamat, isi) {
  const r = await fetch(alamat, { signal: AbortSignal.timeout(5000), ...(isi && { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(isi) }) });
  if (!r.ok) throw new Error(r.status);
  return r.json();
}

/* Ambil data terbaru dari SQLite. Hasilnya false kalau halaman ini dibuka tanpa backend. */
export async function ambilData() {
  let d;
  try { d = await tanya("api/data"); } catch { return false; }
  if (!d?.os?.length || !d.game?.length || !d.desktop || !d.edisi || !d.sumber || !d.prosesor || !d.grafis) return false;
  pasangData(d);
  return true;
}

export const ambilHasil = kode => tanya(`api/hasil/${kode}`);

/* Simpan jawaban dan kembalikan kodenya. Nama perangkat dan OS sekarang sengaja nggak dikirim. */
export async function simpanHasil({ cpu, gen, gpu, gpu2, tipeDisk, sikap, gaya, ram, tipeRam, disk, level, saklar32, guna, wajib, game, belum }) {
  return (await tanya("api/hasil", { cpu, gen, gpu, gpu2, tipeDisk, sikap, gaya, ram, tipeRam, disk, level, saklar32, guna, wajib, game, belum })).kode;
}
