/* Menjaga arah impor: tiap lapis cuma boleh memakai lapis sebelumnya (lihat web/js/main.js) */
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, posix, relative, sep } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const AKAR = join(dirname(fileURLToPath(import.meta.url)), "../web/js");
const LAPIS = ["util.js", "data", "logika", "keadaan.js", "layanan", "tampilan", "main.js"];
const urutan = berkas => LAPIS.indexOf(berkas.split("/")[0]);

const modul = readdirSync(AKAR, { recursive: true, withFileTypes: true }).filter(f => f.isFile())
  .map(f => relative(AKAR, join(f.parentPath, f.name)).split(sep).join("/"));

test("nggak ada impor yang melawan arah", () => {
  for (const m of modul) {
    for (const [, tujuan] of readFileSync(join(AKAR, m), "utf8").matchAll(/^import .*?"(\..*?)";/gm)) {
      const t = posix.normalize(posix.join(posix.dirname(m), tujuan));
      assert.ok(modul.includes(t), `${m} mengimpor ${t} yang nggak ada`);
      assert.ok(urutan(t) <= urutan(m), `${m} (lapis ${LAPIS[urutan(m)]}) nggak boleh mengimpor ${t}`);
    }
  }
});
