/* Menebak bentuk komputernya dari nama prosesor: true kalau PC desktop.
   Yang menentukan akhirannya. i5-12400F itu desktop, i5-1240P itu laptop.
   Kalau cuma tahu serinya, dianggap desktop kalau prosesornya nggak punya grafis bawaan. */
export function diDesktop(j) {
  const t = (j.namaCpu || "").toLowerCase();
  if (j.cpu === "xeon" || /threadripper|\bfx-|phenom|athlon (ii|x[24])/.test(t)) return true;
  if (!t) return j.cpu !== "tahu" && j.gpu === "tanpa";
  const m = t.match(/(\d{3,5})([a-z]*\d?[a-z]*)$/);
  if (!m) return false;
  const n = +m[1], akhir = m[2];
  if (j.cpu === "ryzen") return n >= 1000 ? /^(x|xt|x3d|g|ge|gt|f|af|xf)?$/.test(akhir) : /^ge?$/.test(akhir);
  if (j.cpu === "core" || j.cpu === "ultra") return !/core m|-n\d/.test(t) && /^(k|kf|ks|f|t|s|r|c|x|xe)?$/.test(akhir);
  if (j.cpu === "celeron") return /\b[gej]\d{4}/.test(t);
  if (j.cpu === "lawas") return /\b[eq]\d{4}/.test(t);
  if (j.cpu === "amdlain") return /^(k|g|ge)$/.test(akhir) || /\ba\d/.test(t) && !akhir && n >= 5300 && n % 100 === 0;
  return false;
}
