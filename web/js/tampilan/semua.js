/* Menggambar ulang seluruh hasil dari keadaan sekarang. */
import { keadaan } from "../keadaan.js";
import { hitung } from "../logika/skor.js";
import { gambarAplikasi } from "./aplikasi.js";
import { $ } from "./dom.js";
import { gambarGame } from "./game.js";
import { gambarHasil } from "./hasil.js";
import { gambarBentuk, gambarLayar, gambarStiker } from "./komputer.js";
import { gambarKotak } from "./kotak.js";
import { gambarPeringkat } from "./peringkat.js";
import { gambarUpgrade } from "./upgrade.js";

export function gambarSemua() {
  const { lolos, gugur, kompromi } = hitung(keadaan.jawaban), terbaik = lolos[0];
  const manual = terbaik.edisi.find(e => e.os.desktop && e.os.desktop === keadaan.edisiPilihan[terbaik.os.id]);
  const juara = manual ? { ...manual, edisi: terbaik.edisi, edisiGugur: terbaik.edisiGugur } : terbaik;
  keadaan.hasil = juara;
  gambarKotak(juara);
  gambarLayar(juara.os);
  gambarStiker();
  gambarBentuk();
  gambarHasil(juara, kompromi);
  gambarUpgrade(juara);
  gambarAplikasi(juara);
  gambarGame(juara);
  gambarPeringkat(lolos, gugur);
  $("pesanBagi").textContent = "";
}
