/* Menerjemahkan nama prosesor dan kartu grafis jadi pilihan di form.
   Semua fungsi di sini cuma mengolah teks, nggak menyentuh halaman. */
import { seriCpu, seriGpu } from "./pola.js";

export const rapikan = t => t.replace(/\((r|tm|c)\)|[®™©]/gi, " ").replace(/[ \t]+/g, " ");

/* ---------- Prosesor: nama -> { cpu, gen } ---------- */
export function bacaCpu(teks) {
  const t = rapikan(teks).toLowerCase();
  const hasil = (cpu, gen) => ({ cpu, gen }), tambahan = seriCpu(t);
  let m;
  if (tambahan) return tambahan;

  // AMD
  if (/ryzen ai max/.test(t)) return hasil("ryzen", "aimax");
  if (/ryzen ai/.test(t)) return hasil("ryzen", /\b4\d\d\b/.test(t) ? "ai400" : "ai300");
  if (/ryzen z\d/.test(t)) return hasil("ryzen", "z");
  if ((m = t.match(/(?:ryzen|threadripper)(?: threadripper)?(?: \d(?= ))?(?: pro)? ?(\d{3,5})(x3d|[a-z]{0,2})/))) {
    const n = +m[1];
    if (n >= 1000 && n < 2000) return hasil("ryzen", "1000");
    if (n >= 2000 && n < 3000) return hasil("ryzen", /^(g|ge|u|h)$/.test(m[2]) ? "2000u" : "2000");
    return hasil("ryzen", n < 1000 ? "200" : n >= 9000 ? "9000" : `${Math.floor(n / 1000)}000`);
  }
  if ((m = t.match(/ryzen.*?\b([1-9])000\b/))) return hasil("ryzen", `${m[1]}000`);
  if (/ryzen/.test(t)) return null;                              // serinya nggak disebut
  if (/athlon.*\b2[0-4]0ge\b/.test(t)) return hasil("amdlain", "200");
  if (/athlon.*(silver|gold|pro (200u|300u|3\d[45]5b)|\b3\d0u|3000g|3\d0ge)|amd 30[12][05]e/.test(t)) return hasil("amdlain", "baru");
  if (/athlon (x4 [89]\d\d|5\d\d0)|\b(a(4|6|8|9|10|12)|e[12])[- ]\d{4}|\be-?[2-4]\d0\b.*amd|amd e-?[2-4]\d0|amd c-\d0|\bfx ?-? ?\d{4}/.test(t)) return hasil("amdlain", "apu");
  if (/athlon|turion|phenom|sempron/.test(t)) return hasil("amdlain", "lawas");

  // Intel Xeon. Yang khusus server (Gold, Silver, D, dan seterusnya) sengaja nggak dikenali.
  if ((m = t.match(/\be[357]-\d{4}\w*(?: ?v(\d))?/))) return hasil("xeon", m[1] ? String(Math.min(+m[1], 5)) : "1");
  if (/xeon/.test(t)) {
    if (/\bw\d?-\d{4}|\be-2\d{3}/.test(t)) return hasil("xeon", "w");
    return /\b[elwx][357]\d{3}\b/.test(t) ? hasil("xeon", "0") : null;
  }

  // Intel Core
  if (/core ultra|\bultra [3579]\b/.test(t)) return hasil("ultra", (t.match(/ultra \w+ (?:pro )?([123])\d\d/) || t.match(/seri(?:es)? ?([123])/) || [0, "1"])[1]);
  if (/\bi3-n3\d\d|\bn(9[57]|100|1[59]0|200|2[59]0|3[05]5?0?)\b/.test(t)) return hasil("celeron", "n");
  const genCore = g => hasil("core", String(Math.min(Math.max(g, 1), 14)));
  if ((m = t.match(/\bi[3579][- ]?(\d)y\d\d/)) || (m = t.match(/\bm[357]?-(\d)y\d\d/))) return genCore(+m[1]);
  if (/\bi[3579] cpu/.test(t)) return genCore(1);                // penulisan khas gen 1
  if ((m = t.match(/\bi[3579][- ]?(\d{3,5})/))) {
    const n = m[1];
    return genCore(n.length === 3 ? 1 : n.length === 5 || /^1[0-4]/.test(n) ? +n.slice(0, 2) : +n[0]);
  }
  if ((m = t.match(/\bi[3579]\b.*?\bgen(?:erasi)?[ -]?(\d{1,2})|\b(\d{1,2})(?:th|rd|nd|st) gen/)) && /\bi[3579]\b/.test(t)) return genCore(+(m[1] || m[2]));
  if (/\bcore [3579] \d{3}/.test(t)) return hasil("core", "seri");

  // Celeron dan Pentium
  if (/pentium (4|m|iii|d)\b|celeron m\b|celeron d\b/.test(t)) return hasil("lawas", /pentium d\b/.test(t) ? "64" : "32");
  if (/celeron|pentium|\b[nj][2-6]\d{3}\b/.test(t)) {
    if ((m = t.match(/\b([njgtepb]|su)?(\d{3,4})([a-z]{0,2})\b/))) {
      const huruf = m[1] || "", n = +m[2];
      if (huruf === "n" || huruf === "j") return hasil("celeron", n >= 4000 && n !== 4200 && n !== 4205 ? "baru" : "tengah");
      if (huruf === "g") return hasil("celeron", n >= 4900 ? "baru" : n >= 3000 || (n >= 1800 && n < 2000) ? "tengah" : "lama");
      if (["t", "e", "p", "b", "su"].includes(huruf)) return hasil("celeron", "lama");
      if ([3867, 4417, 4425].includes(n) || (n >= 4205 && n < 4400) || n >= 5000) return hasil("celeron", "baru");
      return hasil("celeron", n >= 2950 ? "tengah" : "lama");
    }
    return null;
  }

  // Atom dan yang lebih tua
  if (/atom/.test(t)) return hasil("atom", /\bn2[78]0\b|\bz5\d\d/.test(t) ? "32" : /\bz[38]\d{3}|x[57]-/.test(t) ? "z" : "64");
  if (/core ?2|\bq[689]\d{3}\b/.test(t)) return hasil("lawas", "64");
  if (/core duo|genuine intel.*t[12]\d{3}/.test(t)) return hasil("lawas", "32");
  return null;
}

/* ---------- Kartu grafis: nama -> { gpu, cpu?, gen?, tebak? } ----------
   Grafis bawaan ikut memberi tahu prosesornya. "tebak" berarti
   mereknya pasti, tapi serinya masih perkiraan. */
export function bacaGpu(teks) {
  let t = rapikan(teks).toLowerCase();
  if (!/radeon|amd/.test(t)) t = t.replace(/\b(u?hd) (p?\d{3,4})\b/, "$1 graphics $2");   // orang biasa menulis "UHD 620"
  const dari = (gpu, cpu, gen, tebak = true) => ({ gpu, cpu, gen, tebak }), tambahan = seriGpu(t);
  let m;
  if (tambahan) return tambahan;

  // NVIDIA
  if (/nvidia|geforce|quadro|\brtx\b|\bgtx\b|\bmx ?\d{3}\b|\bgt ?\d{3,4}m?\b/.test(t)) {
    if ((m = t.match(/rtx ?(?:a|pro )?([2-5])0[5-9]0/))) return { gpu: `rtx${m[1]}0` };
    if (/rtx/.test(t)) return { gpu: "rtx30" };                  // seri workstation
    if (/gtx 16|mx[45]\d0|\bt\d{3,4}\b/.test(t)) return { gpu: "gtx16" };
    if (/gtx 10\d\d|gt 1030|quadro p\d/.test(t)) return { gpu: "gtx10" };
    if (/mx\d{3}/.test(t)) return { gpu: "mx" };
    if (/gtx (9\d\d|7[45][05])|9[34]0mx?|920mx|quadro m\d/.test(t)) return { gpu: "gtx900" };
    return /\d/.test(t) ? { gpu: "nvlama" } : null;
  }

  // AMD: bedakan bawaan (pasti prosesor AMD) dan terpisah (prosesornya bisa Intel)
  if (/radeon|\bamd\b|\bati\b|\bvega\b|\brx ?\d{3,4}/.test(t)) {
    if (/ryzen/.test(t) && !/radeon/.test(t)) return null;
    if ((m = t.match(/rx ?([4-9])\d{2,3}/)) && !/rx vega/.test(t)) return { gpu: /rx ?\d{4}/.test(t) ? `rx${m[1]}000` : "rx500" };
    if (/rx vega (56|64)|radeon vii|radeon pro w/.test(t)) return { gpu: "rx5000" };
    if (/stoney|carrizo|bristol|mullins|kabini|beema|kaveri|richland|trinity|wrestler|llano|godavari|r[2-7] graphics/.test(t)) return dari("apu", "amdlain", "apu", false);
    if ((m = t.match(/\b(6[1-8]0|7[4-8]0|8[2-9]0)m\b/))) return m[1][0] === "6" ? dari("m600", "ryzen", "6000") : m[1][0] === "7" ? dari("m700", "ryzen", "7000") : dari("m800", "ryzen", "ai300");
    if (/(r[579]|hd) ?m\d{3}|r[579] [mr]?\d{3}|hd \d{4}[mg]?|radeon (5|6)\d\d(x|\/| series| mobile|\s*$|\s*\()|firepro|\bati\b(?!\])/.test(t)) return { gpu: "radeonlama" };
    if (/80[456][05]s\b/.test(t)) return dari("m8000s", "ryzen", "aimax", false);
    if (/rembrandt/.test(t)) return dari("m600", "ryzen", "6000");
    if (/phoenix|hawk/.test(t)) return dari("m700", "ryzen", "7000");
    if (/cezanne|barcelo|lucienne/.test(t)) return dari("radeong", "ryzen", "5000");
    if (/renoir/.test(t)) return dari("radeong", "ryzen", "4000");
    if (/vega 7\b/.test(t)) return dari("radeong", "ryzen", "5000");       // cuma ada di seri 4000 dan 5000
    if (/vega|raven|picasso/.test(t)) return dari("vega", "ryzen", "3000");
    if (/graphics|radeonsi/.test(t)) return dari("radeong", "ryzen", "5000");
    return null;
  }

  // Intel
  if (/\barc\b/.test(t)) return /\bb3[79]0\b/.test(t) ? dari("arcb", "ultra", "3") : /\b[ab]\d{3}m?\b/.test(t) ? { gpu: "arcg" } : dari("arcb", "ultra", "1");
  if (/iris/.test(t)) {
    if (/iris xe|tgl|adl|rpl|tigerlake|alder|raptor/.test(t)) return dari("irisxe", "core", "11");
    m = t.match(/(\d{3,4})/);
    const n = m ? +m[1] : 0;
    if (n >= 5000 || /iris pro/.test(t)) return dari("irislama", "core", n >= 6000 ? "5" : "4");
    return dari("irisplus", "core", [645, 655].includes(n) ? "8" : [640, 650].includes(n) ? "7" : n && n < 600 ? "6" : "10");
  }
  if (/uhd/.test(t)) {
    if (/uhd graphics 60[05]|glk|gemini|jsl|jasper/.test(t)) return dari(/jsl|jasper/.test(t) ? "uhd7" : "uhdc", "celeron", "baru", false);
    if (/adl-n|alder lake-n/.test(t)) return dari("uhd7", "celeron", "n", false);
    if (/uhd graphics p?6[1-3]\d/.test(t)) return dari("uhd6", "core", "8");
    return dari("uhd7", "core", "11");
  }
  if (/gma|945g|965|\b4 series|n10 family/.test(t) && /intel|gma/.test(t)) return { gpu: "gma" };
  if (/hd graphics|intel.*(graphics|vga)/.test(t)) {
    if ((m = t.match(/hd graphics p?(\d{3,4})/))) {
      const n = +m[1];
      if ([400, 405, 500, 505].includes(n)) return dari("hdc", "celeron", "tengah", false);
      if (n >= 2000 && n <= 4000) return dari("hd3", "core", n === 4000 || n === 2500 ? "3" : "2", false);
      return n > 4000 ? dari("hd4", "core", n >= 5300 ? "5" : "4", false) : dari("hd6", "core", n >= 600 ? "7" : "6", false);
    }
    if (/3rd gen|ivy|ivb/.test(t)) return dari("hd3", "core", "3", false);
    if (/2nd gen|sandy|snb/.test(t)) return dari("hd3", "core", "2", false);
    if (/haswell|4th gen|hsw/.test(t)) return dari("hd4", "core", "4", false);
    if (/broadwell|bdw/.test(t)) return dari("hd4", "core", "5", false);
    if (/skylake|\bskl/.test(t)) return dari("hd6", "core", "6", false);
    if (/kaby|\bkbl/.test(t)) return dari("hd6", "core", "7", false);
    return dari("hd", "core", "");
  }
  return null;
}

/* ---------- Nama yang enak dibaca di kotak pilihan ---------- */
const POLA_CPU = /\b(?:(?:amd|intel) )?(?:ryzen(?: ai)?(?: max\+?)?(?: threadripper)?(?: \d)?(?: pro)?(?: hx)?(?: pro)? \w*\d{3,5}\w*|ryzen(?: ai)? z\d(?: extreme| go| a)?|athlon(?: silver| gold| ii| 64| x[24])* \w*\d+\w*|core ultra \d \d{3}\w*|core 2 (?:duo|quad|extreme)(?: \w*\d+\w*)?|(?:core )?i[3579][- ]n?\w*\d+\w*|core [3579] \d{3}\w*|core m[357]?-\w+|celeron(?: m)? [a-z]{0,2}\d+\w*|xeon \w*-?\d{4}\w*(?: ?v\d)?|e[357]-\d{4}\w*(?: ?v\d)?|pentium(?: silver| gold| dual-core)? [a-z]{0,2}\d+\w*|atom (?:x[357]-)?\w*\d+\w*|(?:e1|e2|a4|a6|a8|a9|a10|a12)-\d{4}\w*|fx ?-?\d{4}p?|n\d{2,3}\b)/i;
const EJAAN = { amd: "AMD", intel: "Intel", ryzen: "Ryzen", threadripper: "Threadripper", core: "Core", ultra: "Ultra", celeron: "Celeron", pentium: "Pentium", athlon: "Athlon", xeon: "Xeon", atom: "Atom",
  silver: "Silver", gold: "Gold", pro: "PRO", ai: "AI", hx: "HX", max: "Max", "max+": "Max+", duo: "Duo", quad: "Quad", extreme: "Extreme" };
export function rapikanNamaCpu(teks) {
  const t = rapikan(teks).replace(/\bCPU\b|\bAPU\b/g, " ").replace(/ +/g, " ").replace(/(\d) ?\/ ?/g, "$1, ").trim();
  const nama = (t.match(POLA_CPU) || [t.replace(/ (with|w\/) .*$| @.*$| processor.*$/i, "")])[0];
  return nama.split(" ").map(k => EJAAN[k.toLowerCase()] || (/^(i[3579]|x[357]-\w+|m[357]-\w+)$|^i[3579]-/i.test(k) ? k[0].toLowerCase() + k.slice(1).toUpperCase() : /^v\d$/i.test(k) ? k.toLowerCase() : /\d/.test(k) ? k.toUpperCase() : k)).join(" ").replace("FX -", "FX-").slice(0, 44).trim();
}
export function rapikanNamaGpu(teks) {
  let t = rapikan(teks).replace(/^gpu\s*:\s*/i, "").trim(), m;
  if ((m = t.match(/^angle \([^,]+, (?:angle metal renderer: )?(.+?)(?: \(0x|,? direct3d| \(radeonsi|, opengl|, unspecified|$)/i))) t = m[1];
  if (/controller\s*:/i.test(t)) {
    const kurung = [...t.matchAll(/\[([^\]]+)\]/g)].map(x => x[1]).filter(x => x !== "AMD/ATI").pop();
    const merek = /nvidia/i.test(t) ? "NVIDIA" : /amd/i.test(t) ? "AMD" : "Intel";
    t = `${merek} ${(kurung || t.replace(/^.*?corporation /i, "").replace(/\(rev.*$/i, "")).split(" / ")[0]}`;
  }
  t = t.replace(/^mesa /i, "").replace(/ \((?!R).*$/, "").replace(/ +/g, " ").trim();
  return t.length > 44 ? t.slice(0, 43).trim() + "\u2026" : t;
}
