/* Warna wallpaper OS untuk latar bagian hasil. Teks di atasnya putih, jadi warnanya
   digelapkan seperlunya tanpa mengubah coraknya. */

const keRgb = hex => {
  const h = hex.slice(1), n = h.length === 3 ? [...h].map(x => x + x).join("") : h;
  return [0, 2, 4].map(i => parseInt(n.slice(i, i + 2), 16));
};
const terang = rgb => {
  const [r, g, b] = rgb.map(x => { x /= 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
/* Kontras WCAG antara putih dan warna ini */
export const kontrasPutih = rgb => 1.05 / (terang(rgb) + 0.05);

export function gelapkan(hex, minimal) {
  let rgb = keRgb(hex);
  while (kontrasPutih(rgb) < minimal) rgb = rgb.map(x => x * 0.96);
  return rgb.map(Math.round);
}

/* Tiga warna: langit, bukit belakang, bukit depan. Tiap lapis lebih gelap dari yang di belakangnya. */
export function wallpaper(layar) {
  const langit = gelapkan(layar.bg, 7.2), dasar = kontrasPutih(langit);
  return [langit, gelapkan(layar.a || layar.bg, dasar * 1.22), gelapkan(layar.b || layar.a || layar.bg, Math.min(16, dasar * 1.6))];
}
