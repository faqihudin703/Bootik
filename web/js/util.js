/* Fungsi kecil yang dipakai di banyak tempat. Nggak bergantung ke berkas lain. */

/* Teks dari luar (nama perangkat, isi database) harus lewat sini sebelum masuk ke HTML */
export const aman = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const angka = n => String(n).replace(".", ",");
export const tulisDisk = gb => gb >= 1000 ? `${gb / 1000} TB` : `${gb} GB`;
export const tulisTanggal = t => new Date(`${t}T00:00`).toLocaleDateString("id-ID", { dateStyle: "long" });
export const namaPenuh = os => `${os.nama} ${os.versi}`.trim();
