/* Petunjuk spek yang mau dibocorkan browser. Yang nggak bisa dibaca dikembalikan kosong. */
import { bacaOS } from "../logika/os-kini.js";

export async function osBrowser() {
  const ua = navigator.userAgent;
  if (/CrOS/.test(ua)) return bacaOS("ChromeOS");
  if (/Macintosh/.test(ua)) return bacaOS("macOS");
  if (/Windows/.test(ua)) {
    if (/NT 6/.test(ua)) return bacaOS(/NT 6\.1/.test(ua) ? "Windows 7" : "Windows 8");
    try {   // Chrome dan Edge bisa membedakan Windows 10 dan 11
      const { platformVersion } = await navigator.userAgentData.getHighEntropyValues(["platformVersion"]);
      const v = parseInt(platformVersion);
      if (v) return bacaOS(v >= 13 ? "Windows 11" : "Windows 10");
    } catch {}
    return bacaOS("Windows");
  }
  return /Linux|X11/.test(ua) ? bacaOS("Linux") : null;
}

/* Di macOS angkanya nggak bisa dipegang: Safari membatasinya, dan Chrome bisa melaporkan jumlah core
   fisik alih-alih thread. Jadi di sana dianggap nggak terbaca (0). */
export const threadBrowser = () => /Macintosh/.test(navigator.userAgent) ? 0 : navigator.hardwareConcurrency;

export function namaGpuBrowser() {
  try {
    const gl = document.createElement("canvas").getContext("webgl");
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    return String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  } catch { return ""; }
}

export async function pastiLaptop() {
  try {   // baterai yang sedang dipakai atau belum penuh cuma ada di laptop. PC selalu melapor 100% dan mengisi.
    const b = await Promise.race([navigator.getBattery(), new Promise((_, tolak) => setTimeout(tolak, 800))]);
    return !b.charging || b.level < 1;
  } catch { return false; }
}
