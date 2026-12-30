/* Pembantu kecil untuk halaman. */

export const $ = id => document.getElementById(id);
export const li = arr => arr.map(t => `<li>${t}</li>`).join("");

/* Salin teks, lalu ganti tulisan tombolnya sebentar. "gagal" boleh fungsi untuk jalan lain. */
export async function salin(tombol, teks, gagal, lama) {
  const semula = tombol.dataset.semula ??= tombol.textContent;   // tetap benar walau ditekan dua kali
  try { await navigator.clipboard.writeText(teks); tombol.textContent = "Tersalin"; }
  catch { tombol.textContent = gagal(); }
  setTimeout(() => tombol.textContent = semula, lama);
}
