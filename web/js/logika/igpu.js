/* Dari tipe prosesor ke grafis bawaannya.

   grafisBawaan(cpu, gen, nama) mengembalikan { gpu, nama, tebak }
     gpu   : kunci di GRAFIS (data/grafis.js), atau "tanpa"
     nama  : nama persisnya, kosong kalau cuma tahu keluarganya
     tebak : true kalau cuma tahu generasinya, bukan tipenya

   Akhiran yang paling menentukan:
     Intel F/KF, AMD F      tanpa grafis bawaan
     Ryzen 1000–5000 desktop tanpa G/GE/GT  tanpa grafis bawaan
     Ryzen 7000 ke atas     desktop pun punya, kecuali F */

import { PROSESOR } from "../data/prosesor.js";

/* Kalau yang diketahui cuma generasinya */
const BAWAAN = {
  ryzen: { ai400: "m800", aimax: "m8000s", ai300: "m800", 200: "m700", 9000: "radeong", 8000: "m700", 7000: "radeong", 6000: "m600", 5000: "radeong", 4000: "radeong", 3000: "vega", 2000: "tanpa", "2000u": "vega", 1000: "tanpa", z: "m700" },
  core: { seri: "irisxe", 14: "uhd7", 13: "irisxe", 12: "irisxe", 11: "irisxe", 10: "uhd7", 9: "uhd6", 8: "uhd6", 7: "hd6", 6: "hd6", 5: "hd4", 4: "hd4", 3: "hd3", 2: "hd3", 1: "hd" },
  ultra: { 3: "arcb", 2: "arcb", 1: "arcb" },
  xeon: { w: "tanpa", 5: "tanpa", 4: "tanpa", 3: "tanpa", 2: "tanpa", 1: "tanpa", 0: "tanpa" },
  celeron: { n: "uhd7", baru: "uhdc", tengah: "hd", lama: "hd" },
  amdlain: { baru: "vega", 200: "vega", apu: "apu", lawas: "tahu" },
  atom: { z: "hd", 64: "gma", 32: "gma" }, lawas: { 64: "gma", 32: "gma" }, tahu: { 4: "tahu", 3: "tahu", 2: "tahu", 1: "tahu" }
};

export function grafisBawaan(cpu, gen, nama = "") {
  const t = nama.toLowerCase();
  const seri = PROSESOR[cpu]?.gen.find(g => g.v === gen);
  if (seri?.gpu) return /\d{3}k?f\b/.test(t) ? { gpu: "tanpa", nama: "", tebak: false } : { gpu: seri.gpu, nama: "", tebak: true };   // seri tambahan
  const pas = t && (cpu === "ryzen" ? igpuRyzen(t) : cpu === "core" ? igpuCore(t, +gen) : cpu === "ultra" ? igpuUltra(t) : cpu === "xeon" ? igpuXeon(t, gen) : cpu === "celeron" ? igpuCeleron(t) : cpu === "amdlain" ? igpuAmdLain(t) : null);
  if (pas) return { gpu: pas[0], nama: pas[1] || "", tebak: false };
  return { gpu: BAWAAN[cpu]?.[gen] || "tahu", nama: "", tebak: true };
}

/* Jumlah unit Vega. Sejak seri 4000 AMD cuma menulis "Radeon Graphics" di sistem,
   padahal isinya tetap Vega sampai seri 5000 (dan 7030). Angkanya dari tabel spesifikasi AMD. */
function unitVega(n, x) {
  if (n >= 7000) return n >= 7700 ? 8 : n >= 7400 ? 7 : 6;
  if (n >= 4000) {
    if (n === 5125) return 3;
    if (n === 4300 && x === "u" || n === 4450) return 5;
    if (n % 1000 < 500 || n === 4500 || n === 5560 || n === 5500 && x === "h" || (n === 4600 || n === 4650) && !/^g/.test(x)) return 6;
    if (n >= 5700 || n >= 4900 && n < 5000 || n >= 4700 && n < 4800 && /^g/.test(x) || n === 4800 && x === "u") return 8;
    return 7;
  }
  if (n >= 3000) return { 3100: 3, 3200: x === "u" ? 3 : 8, 3250: 3, 3300: 6, 3350: /^g/.test(x) ? 10 : 6, 3400: 11, 3580: 9, 3700: 10, 3750: 10, 3780: 11 }[n] || 8;
  return { 2200: x === "u" ? 3 : 8, 2300: 6, 2400: 11, 2700: 10, 2800: 11 }[n] || 8;
}

/* ---------- Intel Xeon ----------
   Cuma E3 berakhiran 5 atau 6 (E3-1245, E3-1246), E-2xxxG, dan W-1200 yang punya grafis. */
function igpuXeon(t, gen) {
  if (/e3-12[2-8][56]/.test(t)) return { 1: ["hd3", "Intel HD Graphics P3000"], 2: ["hd3", "Intel HD Graphics P4000"], 3: ["hd4", "Intel HD Graphics P4600"],
    4: ["irislama", "Intel Iris Pro P6300"], 5: /v6/.test(t) ? ["hd6", "Intel HD Graphics P630"] : ["hd6", "Intel HD Graphics P530"] }[gen];
  if (/e-2\d{3}g|w-1[23]\d{2}/.test(t)) return /w-13/.test(t) ? ["uhd7", "Intel UHD Graphics P750"] : ["uhd6", "Intel UHD Graphics P630"];
  return ["tanpa"];
}

/* ---------- AMD Ryzen ---------- */
function igpuRyzen(t) {
  const radeon = (gpu, n) => [gpu, `AMD Radeon ${n}`];
  const TANPA = ["tanpa"], POLOS = ["radeong", "AMD Radeon Graphics"], VEGA = gpu => [gpu, `AMD Radeon Vega ${unitVega(n, x)}`];
  let m;
  if (/threadripper/.test(t)) return TANPA;
  if ((m = t.match(/z(\d)( extreme| go| a)?/)) && /ryzen (ai )?z\d/.test(t))
    return m[1] === "1" ? radeon("m700", m[2] === " extreme" ? "780M" : "740M") : m[2] === " extreme" ? radeon("m800", "890M") : m[2] ? ["m600", "AMD Radeon 680M"] : radeon("m700", "780M");
  if (!(m = t.match(/(\d{2,5})(x3d|hx3d|[a-z]*)\b(?!.*\d{3})/))) return null;
  const n = +m[1], x = m[2], ratus = Math.floor(n / 100) % 10, puluh = Math.floor(n / 10) % 10;

  if (/ai max/.test(t)) return radeon("m8000s", [388, 392, 395].includes(n) ? "8060S" : n >= 385 ? "8050S" : "8040S");
  if (/ai/.test(t)) {
    if (/g/.test(x)) return n % 100 >= 50 ? radeon("m800", "860M") : radeon("m800", "840M");   // versi desktop
    const a = n % 100;
    return radeon("m800", a >= 70 ? "890M" : a >= 60 ? "880M" : a === 50 ? "860M" : a >= 35 && a !== 36 || a === 30 && n >= 400 ? "840M" : "820M");
  }
  if (n < 100) return radeon("m600", "610M");
  if (n < 200 && n % 10 === 0 && n < 180) return radeon("m600", n >= 160 ? "680M" : "660M");
  if (n < 200) return radeon("m700", n >= 180 ? "780M" : n >= 165 ? "760M" : "740M");
  if (n < 300) return radeon("m700", n >= 249 ? "780M" : n >= 224 ? "760M" : "740M");
  if (n < 1000) return radeon("m800", n % 100 >= 45 ? "860M" : "840M");
  if (/^(f|xf)$/.test(x)) return TANPA;
  if (/^hx/.test(t.slice(m.index + m[1].length)) && n >= 7000) return radeon("m600", "610M");
  if (n >= 9000) return POLOS;
  if (n >= 8000) return radeon("m700", ratus >= 7 || n === 8695 ? "780M" : ratus === 6 || n === 8595 ? "760M" : "740M");
  if (n >= 7000) {
    if (n === 7235 || n === 7435) return TANPA;                                   // pengecualian resmi dari AMD
    if (n === 7525) return POLOS;
    if (!x || /^x/.test(x)) return POLOS;                                         // desktop
    if (puluh === 2) return radeon("m600", "610M");
    if (puluh === 3) return n % 10 >= 3 ? radeon("m600", ratus >= 7 ? "680M" : "660M") : VEGA("radeong");
    return radeon("m700", ratus >= 7 ? "780M" : ratus === 6 ? "760M" : "740M");
  }
  if (n >= 6000) return radeon("m600", ratus >= 8 ? "680M" : "660M");
  // Seri 1000 sampai 5000: yang tanpa huruf atau berakhiran X nggak punya
  if (!x || /^(x|t$|e$|le$)/.test(x)) return TANPA;
  return VEGA(n >= 4000 ? "radeong" : "vega");
}

function igpuAmdLain(t) {
  if (/athlon.* x4|sempron.* x[24]/.test(t)) return ["tanpa"];
  const fx = t.match(/fx ?-? ?(\d{4})(p?)/);
  if (fx) return fx[2] || fx[1] === "7500" ? ["apu"] : ["tanpa"];                   // FX desktop nggak punya
  if (/sempron.*\b(26|38)50/.test(t)) return ["apu", "AMD Radeon R3 Graphics"];
  if (/7[012]20[uce]|(silver|gold) \d0\b/.test(t)) return ["m600", "AMD Radeon 610M"];
  if (/athlon.*(silver|gold|3000g|2[0-4]0ge|3[02]0ge|[23]00u|3\d[45]5b)/.test(t)) return ["vega", `AMD Radeon Vega ${/3050[uc]|3045b/.test(t) ? 2 : 3}`];
  return null;
}

/* ---------- Intel Core ---------- */
function igpuCore(t, gen) {
  const TANPA = ["tanpa"];
  const intel = (gpu, n) => [gpu, n && `Intel ${n}`];
  const y = t.match(/-([567])y\d\d/);                                              // Core M dan seri Y
  if (y) return y[1] === "5" ? intel("hd4", "HD Graphics 5300") : intel("hd6", y[1] === "6" ? "HD Graphics 515" : "HD Graphics 615");
  const m = t.match(/(\d{3,5})([a-z]{0,3}\d?[a-z]{0,2})\b(?!.*\d{3})/);
  if (!m) return null;
  const n = +m[1], x = m[2], tier = +(t.match(/i([3579])/) || t.match(/core (\d)/) || [0, 5])[1], akhir = n % 100, sku = n % 1000;
  if (/^(f|kf|hf)$/.test(x)) return TANPA;

  if (/core [3579] \d/.test(t)) {                                                  // Core tanpa huruf i
    if (/^(h|u|hx)$/.test(x)) return intel(tier === 3 || (x === "h" && akhir === 10) ? "uhd7" : "irisxe", "Graphics");
    return intel("uhd7", "Graphics");
  }
  if (gen >= 12) {
    if (/^(u|p|ul|pe|ue|pr|ur)/.test(x)) return tier === 3 ? intel("uhd7", "UHD Graphics") : intel("irisxe", "Iris Xe Graphics");
    if (/^hx/.test(x)) return intel("uhd7", "UHD Graphics");
    if (/^h/.test(x)) return tier === 3 || (tier === 5 && sku < 500) || akhir === 20 || (tier === 7 && akhir === 50) ? intel("uhd7", "UHD Graphics") : intel("irisxe", "Iris Xe Graphics");
    return intel("uhd7", tier === 3 || (tier === 5 && sku < 500) ? "UHD Graphics 730" : "UHD Graphics 770");
  }
  if (gen === 11) {
    if (/^g[47r]/.test(x)) return tier === 3 ? intel("uhd7", "UHD Graphics") : intel("irisxe", "Iris Xe Graphics");
    if (/^h/.test(x)) return n >= 11300 && n < 11400 ? intel("irisxe", "Iris Xe Graphics") : intel("uhd7", "UHD Graphics");
    return intel("uhd7", tier === 5 && sku < 500 ? "UHD Graphics 730" : "UHD Graphics 750");
  }
  if (gen === 10) {
    if (/^x/.test(x)) return TANPA;
    if (/g[47]/.test(x)) return intel("irisplus", "Iris Plus Graphics");
    if (/^(g1|u|y|h)/.test(x)) return intel("uhd7", "UHD Graphics");
    return intel("uhd6", "UHD Graphics 630");
  }
  // Core X dan sebagian prosesor kelas workstation
  if (/^x/.test(x) && !/^xm/.test(x) || /^k?$/.test(x) && ([3820, 3930, 3960, 3970, 4820, 4930, 4960, 5820, 5930, 5960, 6800, 6850, 6900, 6950, 2550, 7640, 7740].includes(n))) return TANPA;
  if (gen === 9 || gen === 8) {
    if (n === 8121) return TANPA;
    if (/y/.test(x)) return intel("uhd6", n === 8210 || n === 8310 ? "UHD Graphics 617" : "UHD Graphics 615");
    if (/u/.test(x)) return [8109, 8259, 8269, 8279, 8559, 8569].includes(n) ? intel("irisplus", "Iris Plus Graphics 655") : [8257, 8557].includes(n) ? intel("irisplus", "Iris Plus Graphics 645") : intel("uhd6", "UHD Graphics 620");
    if (/^g/.test(x)) return intel("hd6", "HD Graphics 630");
    return intel("uhd6", "UHD Graphics 630");
  }
  if (gen === 7) {
    if (/u/.test(x)) return [7267, 7287, 7167, 7567].includes(n) ? intel("irisplus", "Iris Plus Graphics 650") : [7260, 7360, 7560, 7660].includes(n) ? intel("irisplus", "Iris Plus Graphics 640") : intel("hd6", "HD Graphics 620");
    return intel("hd6", "HD Graphics 630");
  }
  if (gen === 6) {
    if (/u/.test(x)) return [6157, 6267, 6287, 6167, 6567].includes(n) ? intel("irisplus", "Iris Graphics 550") : [6260, 6360, 6560, 6650, 6660].includes(n) ? intel("irisplus", "Iris Graphics 540") : intel("hd6", "HD Graphics 520");
    if (/^(hq|r|eq)$/.test(x) && (akhir >= 70 && x !== "eq" || x === "r") || n === 6350 && x === "hq") return intel("irisplus", "Iris Pro Graphics 580");
    return intel("hd6", x === "p" ? "HD Graphics 510" : "HD Graphics 530");
  }
  if (gen === 5) {
    if (/u/.test(x)) return [5157, 5257, 5287, 5557].includes(n) ? intel("irislama", "Iris Graphics 6100") : [5250, 5350, 5550, 5650].includes(n) ? intel("hd4", "HD Graphics 6000") : intel("hd4", "HD Graphics 5500");
    return n === 5700 ? intel("hd4", "HD Graphics 5600") : intel("irislama", "Iris Pro Graphics 6200");
  }
  if (gen === 4) {
    if (/y/.test(x)) return intel("hd4", "HD Graphics 4200");
    if (/u/.test(x)) return [4158, 4258, 4288, 4308, 4278, 4558, 4578, 4028].includes(n) ? intel("irislama", "Iris Graphics 5100") : [4250, 4260, 4350, 4360, 4550, 4650].includes(n) ? intel("hd4", "HD Graphics 5000") : intel("hd4", "HD Graphics 4400");
    if (x === "r" || (/^hq$/.test(x) && akhir >= 50)) return intel("irislama", "Iris Pro Graphics 5200");
    return intel("hd4", tier === 3 && n >= 4100 && n < 4300 && /^t?$/.test(x) ? "HD Graphics 4400" : "HD Graphics 4600");
  }
  if (gen === 3) {
    if (x === "p") return TANPA;
    return intel("hd3", /m|u|y|e/.test(x) || /^k/.test(x) || n % 10 === 5 || n === 3770 ? "HD Graphics 4000" : "HD Graphics 2500");
  }
  if (gen === 2) {
    if (x === "p") return TANPA;
    return intel("hd3", /m|u|e/.test(x) || /^k/.test(x) || n % 10 === 5 ? "HD Graphics 3000" : "HD Graphics 2000");
  }
  // Gen 1: i7 dan i5-7xx memakai empat inti tanpa grafis
  if (/qm|xm|^x$/.test(x) || (n >= 700 && !/m|u|e/.test(x))) return TANPA;
  if (/i7-?\s?(720|740|820|840|920|940)\b/.test(t) && !x) return TANPA;
  return intel("hd", "HD Graphics");
}

/* ---------- Intel Core Ultra ---------- */
function igpuUltra(t) {
  const m = t.match(/(\d)(\d{2})([a-z]*)/);
  if (!m) return null;
  const [, seri, akhir, x] = m, n = +akhir;
  if (/^k?f$/.test(x)) return ["tanpa"];
  if (seri === "1") return ["arcb", x === "h" ? "Intel Arc Graphics" : "Intel Graphics"];
  if (seri === "2") return x === "v" ? ["arcb", n >= 50 ? "Intel Arc 140V" : "Intel Arc 130V"] : x === "h" ? ["arcb", n >= 35 ? "Intel Arc 140T" : "Intel Arc 130T"] : ["uhd7", "Intel Graphics"];
  return x === "h" && [58, 68, 88].includes(n) ? ["arcb", "Intel Arc B390"] : x === "h" && n === 38 ? ["arcb", "Intel Arc B370"] : ["arcb", "Intel Graphics"];
}

/* ---------- Celeron, Pentium, N-series ---------- */
function igpuCeleron(t) {
  const m = t.match(/\b(su|[a-z])?-?(\d{2,4})([a-z]{0,2})\b(?!.*\d{3})/);
  if (!m) return null;
  const huruf = m[1] || "", n = +m[2], x = m[3], intel = (gpu, s) => [gpu, `Intel ${s}`];
  if (/^f/.test(x)) return ["tanpa"];
  if (huruf === "n" || huruf === "j") {
    if (n < 1000) return intel("uhd7", "UHD Graphics");
    if (n >= 1000 && n < 3000 || n >= 3500 && n < 3600) return intel("hd", "HD Graphics");
    if (n >= 3000 && n < 3300 || n >= 3700 && n < 3800) return huruf === "n" && n >= 3300 ? intel("hdc", "HD Graphics 405") : intel("hdc", "HD Graphics 400");
    if (n < 4000) return intel("hdc", "HD Graphics 500");
    if (n === 4200 || n === 4205) return intel("hdc", "HD Graphics 505");
    return /^(45|51|6)/.test(m[2]) ? intel("uhd7", "UHD Graphics") : n >= 5000 ? intel("uhdc", "UHD Graphics 605") : intel("uhdc", "UHD Graphics 600");
  }
  if (huruf === "g") {
    if ([6950, 6951, 6960].includes(n)) return intel("hd", "HD Graphics");       // era gen 1
    if (n >= 6900 && n < 7600) return intel("uhd7", "UHD Graphics 710");
    if (n >= 4900) return intel("uhd6", (n >= 5500 && n < 5600) || (n >= 5600 && n < 5900) || n >= 6500 && n < 6900 ? "UHD Graphics 630" : "UHD Graphics 610");
    if (n >= 4500) return intel("hd6", n >= 4600 ? "HD Graphics 630" : n >= 4560 ? "HD Graphics 610" : "HD Graphics 530");
    if (n >= 3900) return intel("hd6", n >= 3930 && n < 4000 ? "HD Graphics 610" : "HD Graphics 510");
    return intel("hd", "HD Graphics");
  }
  if (huruf === "p") return intel("hd", "HD Graphics");
  if (["t", "e", "su"].includes(huruf)) return ["gma"];
  if (/^y/.test(x) && n >= 4400) return intel("hd6", n === 4405 ? "HD Graphics 515" : "HD Graphics 615");
  if ([4205, 4305, 5405].includes(n)) return intel("uhd6", "UHD Graphics 610");
  if (n >= 5205) return intel("uhd7", "UHD Graphics");
  if ([3855, 3955, 4405].includes(n)) return intel("hd6", "HD Graphics 510");
  if (n >= 3865 && n < 4500) return intel("hd6", "HD Graphics 610");
  if (n < 1000 && huruf !== "b" && huruf !== "u" && !(n > 800 && n % 10 === 7)) return ["gma"];
  return intel("hd", "HD Graphics");
}
