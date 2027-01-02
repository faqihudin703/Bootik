//! Semua urusan SQLite. Isi awal diambil dari backend/data/*.json yang
//! ikut tertanam di program, jadi database bisa dibuat ulang kapan saja.

use std::sync::{Mutex, MutexGuard};

use rusqlite::{params, Connection, OptionalExtension};
use serde_json::{json, Map, Value};

use crate::Galat;

/// Naikkan angka ini setiap isi backend/data/ berubah.
const VERSI_DATA: i64 = 3;
/// Sama, khusus prosesor.json dan grafis.json. Seri yang ditambahkan lewat usulan nggak ikut diganti.
const VERSI_PERANGKAT: i64 = 2;
/// Naikkan kalau skor.json atau aplikasi.json berubah. Yang sudah diganti lewat usulan nggak ditimpa.
const VERSI_SKOR: i64 = 2;
/// Tanggal angka di backend/data/ dicek dengan tangan.
const TANGGAL_DATA: &str = "2026-12-29";

const SKEMA: &str = "
CREATE TABLE IF NOT EXISTS meta    (kunci TEXT PRIMARY KEY, nilai TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS os      (id TEXT PRIMARY KEY, urut INTEGER NOT NULL, data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS desktop (id TEXT PRIMARY KEY, urut INTEGER NOT NULL, data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS edisi   (os_id TEXT NOT NULL REFERENCES os(id), desktop_id TEXT NOT NULL REFERENCES desktop(id),
                                    urut INTEGER NOT NULL, data TEXT NOT NULL, PRIMARY KEY (os_id, desktop_id));
CREATE TABLE IF NOT EXISTS game    (id TEXT PRIMARY KEY, urut INTEGER NOT NULL, ram REAL, disk REAL, lewat TEXT NOT NULL,
                                    data TEXT NOT NULL, status_cek TEXT, catatan_cek TEXT);
CREATE TABLE IF NOT EXISTS sumber  (id TEXT PRIMARY KEY, nama TEXT NOT NULL, url TEXT NOT NULL, pola_ram TEXT NOT NULL, pola_disk TEXT NOT NULL,
                                    ram REAL NOT NULL, disk REAL NOT NULL, manual INTEGER NOT NULL,
                                    status TEXT, ram_baru REAL, disk_baru REAL, dicek TEXT);
CREATE TABLE IF NOT EXISTS keluarga (id TEXT PRIMARY KEY, urut INTEGER NOT NULL, data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS prosesor (id TEXT PRIMARY KEY, keluarga TEXT NOT NULL REFERENCES keluarga(id), urut REAL NOT NULL, data TEXT NOT NULL, tambahan INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS grafis  (id TEXT PRIMARY KEY, urut REAL NOT NULL, data TEXT NOT NULL, tambahan INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS skor    (tabel TEXT NOT NULL, kunci TEXT NOT NULL, nilai REAL NOT NULL, diubah INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (tabel, kunci));
CREATE TABLE IF NOT EXISTS aplikasi (id TEXT PRIMARY KEY, urut INTEGER NOT NULL, data TEXT NOT NULL, diubah INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS kebiasaan (id TEXT PRIMARY KEY, urut INTEGER NOT NULL, data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS setelan (id TEXT PRIMARY KEY, data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS usulan  (no INTEGER PRIMARY KEY, jenis TEXT NOT NULL, sasaran TEXT NOT NULL, isi TEXT NOT NULL, sumber TEXT NOT NULL,
                                    alasan TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'menunggu', dibuat TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS dicek   (game TEXT PRIMARY KEY, tanggal TEXT NOT NULL, hasil TEXT NOT NULL, catatan TEXT NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS hasil   (kode TEXT PRIMARY KEY, jawaban TEXT NOT NULL, dibuat TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
";

pub struct Gudang(Mutex<Connection>);

/// Satu halaman resmi yang memuat syarat sebuah OS.
pub struct Sumber {
    pub id: String,
    pub nama: String,
    pub url: String,
    pub pola_ram: String,
    pub pola_disk: String,
    pub ram: f64,
    pub disk: f64,
    pub manual: bool,
    /// Angka yang terbaca di pengecekan sebelumnya, kalau waktu itu beda dari data
    pub kemarin: Option<(f64, f64)>,
}

pub struct Game {
    pub id: String,
    pub data: Value,
    /// Catatan pengecekan sebelumnya
    pub kemarin: String,
}

impl Gudang {
    pub fn buka(berkas: &str) -> Result<Self, Galat> {
        let c = Connection::open(berkas)?;
        c.execute_batch("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;")?;
        c.execute_batch(SKEMA)?;
        let g = Gudang(Mutex::new(c));
        g.isi_awal()?;
        g.isi_perangkat()?;
        g.isi_skor()?;
        g.isi_kebiasaan()?;
        g.isi_setelan()?;
        g.pindahkan()?;
        Ok(g)
    }

    fn kunci(&self) -> MutexGuard<'_, Connection> {
        // Kunci yang "beracun" tetap aman dipakai: transaksi yang gagal sudah dibatalkan SQLite.
        self.0.lock().unwrap_or_else(|e| e.into_inner())
    }

    fn isi_awal(&self) -> Result<(), Galat> {
        let mut c = self.kunci();
        let ada: Option<String> = c.query_row("SELECT nilai FROM meta WHERE kunci = 'versi'", [], |r| r.get(0)).optional()?;
        if ada.and_then(|v| v.parse::<i64>().ok()) >= Some(VERSI_DATA) {
            return Ok(());
        }
        let baca = |t: &str| serde_json::from_str::<Value>(t);
        let os = baca(include_str!("../data/os.json"))?;
        let desktop = baca(include_str!("../data/desktop.json"))?;
        let edisi = baca(include_str!("../data/edisi.json"))?;
        let game = baca(include_str!("../data/game.json"))?;
        let sumber = baca(include_str!("../data/sumber.json"))?;

        let t = c.transaction()?;
        t.execute_batch("DELETE FROM edisi; DELETE FROM desktop; DELETE FROM os; DELETE FROM game; DELETE FROM sumber;")?;
        for (i, o) in larik(&os)?.iter().enumerate() {
            t.execute("INSERT INTO os VALUES (?1, ?2, ?3)", params![teks(o, "id")?, i as i64, o.to_string()])?;
        }
        for (i, (id, d)) in objek(&desktop)?.iter().enumerate() {
            t.execute("INSERT INTO desktop VALUES (?1, ?2, ?3)", params![id, i as i64, d.to_string()])?;
        }
        for (os_id, daftar) in objek(&edisi)? {
            for (i, (d, isi)) in objek(daftar)?.iter().enumerate() {
                t.execute("INSERT INTO edisi VALUES (?1, ?2, ?3, ?4)", params![os_id, d, i as i64, isi.to_string()])?;
            }
        }
        for (i, g) in larik(&game)?.iter().enumerate() {
            t.execute(
                "INSERT INTO game (id, urut, ram, disk, lewat, data) VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
                params![teks(g, "id")?, i as i64, g["ram"].as_f64(), g["disk"].as_f64(), teks(g, "lewat")?, g.to_string()],
            )?;
        }
        for s in larik(&sumber)? {
            t.execute(
                "INSERT INTO sumber (id, nama, url, pola_ram, pola_disk, ram, disk, manual, dicek) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)",
                params![teks(s, "id")?, teks(s, "nama")?, teks(s, "url")?, teks(s, "polaRam")?, teks(s, "polaDisk")?,
                        s["ram"].as_f64(), s["disk"].as_f64(), s["manual"].as_bool(),
                        // Halaman yang menolak dibaca program nggak diberi tanggal
                        if s["manual"].as_bool() == Some(true) { None } else { Some(TANGGAL_DATA) }],
            )?;
        }
        t.execute("INSERT OR REPLACE INTO meta VALUES ('versi', ?1)", [VERSI_DATA.to_string()])?;
        t.execute("INSERT OR REPLACE INTO meta VALUES ('dicek', ?1)", [TANGGAL_DATA])?;
        t.commit()?;
        Ok(())
    }

    fn isi_perangkat(&self) -> Result<(), Galat> {
        let mut c = self.kunci();
        let ada: Option<String> = c.query_row("SELECT nilai FROM meta WHERE kunci = 'versi_perangkat'", [], |r| r.get(0)).optional()?;
        if ada.and_then(|v| v.parse::<i64>().ok()) >= Some(VERSI_PERANGKAT) {
            return Ok(());
        }
        let prosesor: Value = serde_json::from_str(include_str!("../data/prosesor.json"))?;
        let grafis: Value = serde_json::from_str(include_str!("../data/grafis.json"))?;
        let t = c.transaction()?;
        t.execute_batch("PRAGMA defer_foreign_keys = ON; DELETE FROM prosesor WHERE NOT tambahan; DELETE FROM grafis WHERE NOT tambahan; DELETE FROM keluarga;")?;
        for (i, (k, o)) in objek(&prosesor)?.iter().enumerate() {
            t.execute("INSERT INTO keluarga VALUES (?1, ?2, ?3)", params![k, i as i64, json!({ "t": o["t"], "merek": o["merek"] }).to_string()])?;
            for (n, g) in larik(&o["gen"])?.iter().enumerate() {
                // Kalau seri yang dulu diusulkan sekarang sudah jadi bawaan, yang bawaan yang dipakai
                t.execute("INSERT OR REPLACE INTO prosesor VALUES (?1, ?2, ?3, ?4, 0)", params![format!("{k}:{}", teks(g, "v")?), k, n as f64, g.to_string()])?;
            }
        }
        for (i, (k, g)) in objek(&grafis)?.iter().enumerate() {
            t.execute("INSERT OR REPLACE INTO grafis VALUES (?1, ?2, ?3, 0)", params![k, i as f64, g.to_string()])?;
        }
        t.execute("INSERT OR REPLACE INTO meta VALUES ('versi_perangkat', ?1)", [VERSI_PERANGKAT.to_string()])?;
        t.commit()?;
        Ok(())
    }

    /// Sekali jalan untuk database dari versi lama: catatan syarat dulu tercampur dengan catatan soal Linux,
    /// dan tanggal pengecekan belum dicatat.
    fn pindahkan(&self) -> Result<(), Galat> {
        // Versi lama bisa menyimpan situs Intel, AMD, atau NVIDIA sebagai halaman syarat game.
        // Setelah dihapus, alamat bawaannya dipakai lagi (lihat situs_game).
        self.kunci().execute_batch("UPDATE game SET data = json_remove(data, '$.situs') WHERE data ->> '$.situs' LIKE 'https://%'
            AND (data ->> '$.situs' LIKE '%.intel.com/%' OR data ->> '$.situs' LIKE '%.amd.com/%' OR data ->> '$.situs' LIKE '%.nvidia.com/%');")?;
        // Rapikan game dan usulan dari versi lama: nomor Steam yang ketinggalan, dan spasi bekas tanda ™ di nama
        // Tipe RAM yang didukung tiap seri prosesor juga baru ada belakangan
        for (k, o) in objek(&serde_json::from_str(include_str!("../data/prosesor.json"))?)? {
            for s in larik(&o["gen"])? {
                self.kunci().execute("UPDATE prosesor SET data = json_set(data, '$.ddr', json(?2)) WHERE id = ?1 AND data ->> '$.ddr' IS NULL", params![format!("{k}:{}", teks(s, "v")?), s["ddr"].to_string()])?;
            }
        }
        // Edisi tanpa desktop juga menyusul
        self.kunci().execute("INSERT OR IGNORE INTO desktop VALUES ('tanpa', (SELECT coalesce(max(urut) + 1, 0) FROM desktop), ?1)",
            [serde_json::from_str::<Value>(include_str!("../data/desktop.json"))?["tanpa"].to_string()])?;
        for (os, daftar) in objek(&serde_json::from_str(include_str!("../data/edisi.json"))?)? {
            if !daftar["tanpa"].is_null() {
                self.tambah_edisi(os, "tanpa", &daftar["tanpa"])?;
            }
        }
        for s in larik(&serde_json::from_str(include_str!("../data/sumber.json"))?)?.iter().filter(|s| s["id"].as_str().is_some_and(|i| i.ends_with(":tanpa"))) {
            self.kunci().execute("INSERT OR IGNORE INTO sumber (id, nama, url, pola_ram, pola_disk, ram, disk, manual, dicek) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)",
                params![teks(s, "id")?, teks(s, "nama")?, teks(s, "url")?, teks(s, "polaRam")?, teks(s, "polaDisk")?, s["ram"].as_f64(), s["disk"].as_f64(), s["manual"].as_bool(), "2026-12-31"])?;
        }
        // Kebiasaan "keamanan" baru ada belakangan
        for o in serde_json::from_str::<Value>(include_str!("../data/os.json"))?.as_array().into_iter().flatten() {
            self.kunci().execute("UPDATE os SET data = json_set(data, '$.guna.keamanan', ?2) WHERE id = ?1 AND data ->> '$.guna.keamanan' IS NULL", params![o["id"].as_str(), o["guna"]["keamanan"].as_f64()])?;
            // Catatan khas OS dulunya ditulis di kode web
            for k in ["khas", "kini"] {
                if !o[k].is_null() {
                    self.kunci().execute(&format!("UPDATE os SET data = json_set(data, '$.{k}', json(?2)) WHERE id = ?1 AND json_type(data, '$.{k}') IS NULL"), params![o["id"].as_str(), o[k].to_string()])?;
                }
            }
        }
        self.kunci().execute_batch("UPDATE game SET data = json_set(data, '$.nama', replace(data ->> '$.nama', ' :', ':')) WHERE data ->> '$.nama' LIKE '% :%';
            UPDATE game SET data = json_set(data, '$.steam', CAST(substr(data ->> '$.situs', 36) AS INTEGER))
                WHERE data ->> '$.steam' IS NULL AND data ->> '$.situs' GLOB 'https://store.steampowered.com/app/[0-9]*';
            UPDATE usulan SET isi = json_set(isi, '$.nama', replace(isi ->> '$.nama', ' :', ':')) WHERE status = 'menunggu' AND jenis = 'game_baru' AND isi ->> '$.nama' LIKE '% :%';")?;
        if self.meta("pindah_catat")?.is_some() {
            return Ok(());
        }
        self.kunci().execute_batch("BEGIN;
            UPDATE game SET data = json_set(data, '$.catatSyarat', data ->> '$.catat', '$.catat', '') WHERE id = 'phasmophobia' AND data ->> '$.catat' LIKE 'Syarat minimumnya untuk mode VR%';
            UPDATE game SET data = json_set(data, '$.ssd', json('true'), '$.catat', '') WHERE id = 'bg3' AND data ->> '$.catat' LIKE 'Wajib%SSD%';
            UPDATE game SET data = json_set(data, '$.catat', 'Edisi Bedrock nggak punya versi Linux.', '$.catatSyarat', substr(data ->> '$.catat', 40))
                WHERE id = 'minecraft' AND data ->> '$.catat' LIKE 'Edisi Bedrock nggak punya versi Linux. Pakai grafis%';
            UPDATE usulan SET isi = json_remove(json_set(isi, '$.catatSyarat', isi ->> '$.catat'), '$.catat') WHERE status = 'menunggu' AND sasaran = 'phasmophobia' AND isi ->> '$.catat' LIKE 'Syarat minimumnya untuk mode VR%';
            UPDATE usulan SET isi = json_remove(json_set(isi, '$.ssd', json('true')), '$.catat') WHERE status = 'menunggu' AND sasaran = 'bg3' AND isi ->> '$.catat' LIKE 'Wajib%SSD%';
            INSERT OR IGNORE INTO dicek (game, tanggal, hasil) SELECT sasaran, date(max(dibuat), 'localtime'), 'diusulkan' FROM usulan WHERE jenis = 'game' GROUP BY sasaran;
            INSERT OR REPLACE INTO meta VALUES ('pindah_catat', '1');
            COMMIT;")?;
        Ok(())
    }

    pub fn meta(&self, kunci: &str) -> Result<Option<String>, Galat> {
        Ok(self.kunci().query_row("SELECT nilai FROM meta WHERE kunci = ?1", [kunci], |r| r.get(0)).optional()?)
    }

    pub fn simpan_meta(&self, kunci: &str, nilai: &str) -> Result<(), Galat> {
        self.kunci().execute("INSERT OR REPLACE INTO meta VALUES (?1, ?2)", params![kunci, nilai])?;
        Ok(())
    }

    pub fn hapus_meta(&self, kunci: &str) -> Result<(), Galat> {
        self.kunci().execute("DELETE FROM meta WHERE kunci = ?1", [kunci])?;
        Ok(())
    }

    /// Skor kekuatan dan jalan keluar aplikasi. Yang sudah diganti lewat usulan nggak ditimpa.
    pub fn isi_skor(&self) -> Result<(), Galat> {
        if self.meta("versi_skor")?.and_then(|v| v.parse::<i64>().ok()) >= Some(VERSI_SKOR) {
            return Ok(());
        }
        let skor: Value = serde_json::from_str(include_str!("../data/skor.json"))?;
        let aplikasi: Value = serde_json::from_str(include_str!("../data/aplikasi.json"))?;
        let mut c = self.kunci();
        let t = c.transaction()?;
        t.execute_batch("DELETE FROM skor WHERE NOT diubah; DELETE FROM aplikasi WHERE NOT diubah;")?;
        for (tabel, isi) in objek(&skor)? {
            for (k, n) in objek(isi)? {
                t.execute("INSERT OR IGNORE INTO skor (tabel, kunci, nilai) VALUES (?1, ?2, ?3)", params![tabel, k, n.as_f64()])?;
            }
        }
        for (i, a) in larik(&aplikasi)?.iter().enumerate() {
            t.execute("INSERT OR IGNORE INTO aplikasi (id, urut, data) VALUES (?1, ?2, ?3)", params![teks(a, "id")?, i as i64, a.to_string()])?;
            // Yang sudah diubah dibiarkan, cuma dilengkapi kalau belum punya kelompok
            t.execute("UPDATE aplikasi SET data = json_set(data, '$.grup', ?2) WHERE id = ?1 AND data ->> '$.grup' IS NULL", params![teks(a, "id")?, teks(a, "grup")?])?;
        }
        t.execute("INSERT OR REPLACE INTO meta VALUES ('versi_skor', ?1)", [VERSI_SKOR.to_string()])?;
        t.commit()?;
        Ok(())
    }

    /// Yang sudah diganti lewat usulan nggak ditimpa
    fn isi_kebiasaan(&self) -> Result<(), Galat> {
        for (i, k) in crate::kebiasaan::bawaan()?.iter().enumerate() {
            self.kunci().execute("INSERT OR IGNORE INTO kebiasaan VALUES (?1, ?2, ?3)", params![teks(k, "id")?, i as i64, k.to_string()])?;
        }
        Ok(())
    }

    fn isi_setelan(&self) -> Result<(), Galat> {
        for (id, s) in crate::setelan::bawaan()? {
            self.kunci().execute("INSERT OR IGNORE INTO setelan VALUES (?1, ?2)", params![id, s["nilai"].to_string()])?;
        }
        Ok(())
    }

    pub fn setelan(&self, id: &str) -> Result<Option<Value>, Galat> {
        let d: Option<String> = self.kunci().query_row("SELECT data FROM setelan WHERE id = ?1", [id], |r| r.get(0)).optional()?;
        Ok(d.map(|d| serde_json::from_str(&d)).transpose()?)
    }

    pub fn semua_setelan(&self) -> Result<Value, Galat> {
        let c = self.kunci();
        let mut s = c.prepare("SELECT id, data FROM setelan ORDER BY id")?;
        let b = s.query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?)))?;
        b.map(|b| b.map_err(Galat::from).and_then(|(id, d)| Ok((id, serde_json::from_str(&d)?)))).collect::<Result<Map<_, _>, _>>().map(Value::Object)
    }

    pub fn simpan_setelan(&self, id: &str, data: &Value) -> Result<(), Galat> {
        self.kunci().execute("UPDATE setelan SET data = ?2 WHERE id = ?1", params![id, data.to_string()])?;
        Ok(())
    }

    pub fn kebiasaan(&self, id: &str) -> Result<Option<Value>, Galat> {
        let d: Option<String> = self.kunci().query_row("SELECT data FROM kebiasaan WHERE id = ?1", [id], |r| r.get(0)).optional()?;
        Ok(d.map(|d| serde_json::from_str(&d)).transpose()?)
    }

    pub fn semua_kebiasaan(&self) -> Result<Vec<Value>, Galat> {
        let c = self.kunci();
        let mut s = c.prepare("SELECT data FROM kebiasaan ORDER BY urut")?;
        let b = s.query_map([], |r| r.get::<_, String>(0))?;
        b.map(|b| Ok(serde_json::from_str(&b?)?)).collect()
    }

    pub fn simpan_kebiasaan(&self, id: &str, data: &Value) -> Result<(), Galat> {
        self.kunci().execute(
            "INSERT INTO kebiasaan SELECT ?1, coalesce(max(urut), 0) + 1, ?2 FROM kebiasaan WHERE true
             ON CONFLICT (id) DO UPDATE SET data = excluded.data", params![id, data.to_string()])?;
        Ok(())
    }

    pub fn skor(&self, tabel: &str, kunci: &str) -> Result<Option<f64>, Galat> {
        Ok(self.kunci().query_row("SELECT nilai FROM skor WHERE tabel = ?1 AND kunci = ?2", [tabel, kunci], |r| r.get(0)).optional()?)
    }

    pub fn simpan_skor(&self, tabel: &str, kunci: &str, nilai: f64) -> Result<(), Galat> {
        self.kunci().execute("INSERT OR REPLACE INTO skor VALUES (?1, ?2, ?3, 1)", params![tabel, kunci, nilai])?;
        Ok(())
    }

    pub fn semua_skor(&self) -> Result<Value, Galat> {
        let c = self.kunci();
        let mut s = c.prepare("SELECT tabel, kunci, nilai FROM skor ORDER BY tabel, kunci")?;
        let mut h = json!({});
        for b in s.query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?, r.get::<_, f64>(2)?)))? {
            let (tabel, kunci, n) = b?;
            if h[&tabel].is_null() {
                h[&tabel] = json!({});
            }
            h[&tabel][&kunci] = if n.fract() == 0.0 { json!(n as i64) } else { json!(n) };
        }
        Ok(h)
    }

    pub fn aplikasi(&self, id: &str) -> Result<Option<Value>, Galat> {
        let d: Option<String> = self.kunci().query_row("SELECT data FROM aplikasi WHERE id = ?1", [id], |r| r.get(0)).optional()?;
        Ok(d.map(|d| serde_json::from_str(&d)).transpose()?)
    }

    pub fn semua_aplikasi(&self) -> Result<Vec<Value>, Galat> {
        let c = self.kunci();
        let mut s = c.prepare("SELECT data FROM aplikasi ORDER BY urut")?;
        let b = s.query_map([], |r| r.get::<_, String>(0))?;
        b.map(|b| Ok(serde_json::from_str(&b?)?)).collect()
    }

    pub fn simpan_aplikasi(&self, id: &str, data: &Value) -> Result<(), Galat> {
        self.kunci().execute(
            "INSERT INTO aplikasi SELECT ?1, coalesce(max(urut), 0) + 1, ?2, 1 FROM aplikasi WHERE true
             ON CONFLICT (id) DO UPDATE SET data = excluded.data, diubah = 1", params![id, data.to_string()])?;
        Ok(())
    }

    pub fn ada_grafis(&self, id: &str) -> Result<bool, Galat> {
        Ok(self.kunci().query_row("SELECT EXISTS (SELECT 1 FROM grafis WHERE id = ?1)", [id], |r| r.get(0))?)
    }

    /// Semua data yang dibutuhkan halaman web, dalam satu objek.
    pub fn semua(&self) -> Result<Value, Galat> {
        let (setelan, skor, aplikasi, kebiasaan) = (self.semua_setelan()?, self.semua_skor()?, self.semua_aplikasi()?, self.semua_kebiasaan()?);
        let c = self.kunci();
        let daftar = |sql: &str| -> Result<Vec<(String, Value)>, Galat> {
            let mut s = c.prepare(sql)?;
            let baris = s.query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?)))?;
            baris.map(|b| b.map_err(Galat::from).and_then(|(id, d)| Ok((id, serde_json::from_str(&d)?)))).collect()
        };
        let os: Vec<Value> = daftar("SELECT id, data FROM os ORDER BY urut")?.into_iter().map(|x| x.1).collect();
        let desktop: Map<String, Value> = daftar("SELECT id, data FROM desktop ORDER BY urut")?.into_iter().collect();
        // Status anti-cheat yang berubah ikut dikirim, karena bisa membalik "jalan" jadi "nggak jalan"
        let game: Vec<Value> = daftar("SELECT id, iif(catatan_cek LIKE '%anti-cheat%', json_set(data, '$.berubah', json('true')), data) FROM game ORDER BY urut")?.into_iter().map(|x| x.1).collect();

        let mut edisi = Map::new();
        let mut s = c.prepare("SELECT e.os_id, e.desktop_id, e.data FROM edisi e JOIN os o ON o.id = e.os_id ORDER BY o.urut, e.urut")?;
        for b in s.query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?, r.get::<_, String>(2)?)))? {
            let (o, d, isi) = b?;
            if let Value::Object(m) = edisi.entry(o).or_insert_with(|| json!({})) {
                m.insert(d, serde_json::from_str(&isi)?);
            }
        }

        let mut sumber = Map::new();
        let mut s = c.prepare("SELECT id, nama, url, status, dicek, ram_baru, disk_baru FROM sumber")?;
        for b in s.query_map([], |r| {
            Ok((r.get::<_, String>(0)?, json!({
                "nama": r.get::<_, String>(1)?, "url": r.get::<_, String>(2)?,
                "status": r.get::<_, Option<String>>(3)?, "dicek": r.get::<_, Option<String>>(4)?,
                "ramBaru": r.get::<_, Option<f64>>(5)?, "diskBaru": r.get::<_, Option<f64>>(6)?,
            })))
        })? {
            let (id, v) = b?;
            sumber.insert(id, v);
        }

        let mut prosesor: Map<String, Value> = daftar("SELECT id, data FROM keluarga ORDER BY urut")?.into_iter().map(|(id, mut d)| { d["gen"] = json!([]); (id, d) }).collect();
        for (keluarga, gen) in daftar("SELECT keluarga, data FROM prosesor ORDER BY urut")? {
            if let Some(Value::Array(a)) = prosesor.get_mut(&keluarga).and_then(|k| k.get_mut("gen")) {
                a.push(gen);
            }
        }
        let grafis: Map<String, Value> = daftar("SELECT id, data FROM grafis ORDER BY urut")?.into_iter().collect();

        let dicek: String = c.query_row("SELECT nilai FROM meta WHERE kunci = 'dicek'", [], |r| r.get(0))?;
        Ok(json!({ "dicek": dicek, "os": os, "desktop": desktop, "edisi": edisi, "game": game, "sumber": sumber, "prosesor": prosesor, "grafis": grafis, "skor": skor, "aplikasi": aplikasi, "kebiasaan": kebiasaan, "setelan": setelan }))
    }

    // ---------- Pengecekan ----------

    pub fn daftar_sumber(&self) -> Result<Vec<Sumber>, Galat> {
        let c = self.kunci();
        let mut s = c.prepare("SELECT id, nama, url, pola_ram, pola_disk, ram, disk, manual,
             iif(status = 'berubah', ram_baru, NULL), iif(status = 'berubah', disk_baru, NULL) FROM sumber ORDER BY rowid")?;
        let baris = s.query_map([], |r| {
            Ok(Sumber { id: r.get(0)?, nama: r.get(1)?, url: r.get(2)?, pola_ram: r.get(3)?, pola_disk: r.get(4)?, ram: r.get(5)?, disk: r.get(6)?, manual: r.get(7)?,
                kemarin: r.get::<_, Option<f64>>(8)?.zip(r.get(9)?) })
        })?;
        Ok(baris.collect::<Result<_, _>>()?)
    }

    pub fn daftar_game(&self) -> Result<Vec<Game>, Galat> {
        let c = self.kunci();
        let mut s = c.prepare("SELECT id, data, coalesce(catatan_cek, '') FROM game ORDER BY urut")?;
        let baris = s.query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?, r.get::<_, String>(2)?)))?;
        baris.map(|b| { let (id, d, kemarin) = b?; Ok(Game { id, data: serde_json::from_str(&d)?, kemarin }) }).collect()
    }

    /// Tanggal cuma maju kalau angkanya benar-benar terbaca.
    pub fn catat_sumber(&self, id: &str, status: &str, ram: Option<f64>, disk: Option<f64>) -> Result<(), Galat> {
        self.kunci().execute(
            "UPDATE sumber SET status = ?2, ram_baru = ?3, disk_baru = ?4,
             dicek = CASE WHEN ?2 IN ('cocok', 'berubah') THEN date('now', 'localtime') ELSE dicek END WHERE id = ?1",
            params![id, status, ram, disk],
        )?;
        Ok(())
    }

    pub fn catat_game(&self, id: &str, status: &str, catatan: &str) -> Result<(), Galat> {
        self.kunci().execute("UPDATE game SET status_cek = ?2, catatan_cek = ?3 WHERE id = ?1", params![id, status, catatan])?;
        Ok(())
    }

    pub fn selesai_cek(&self) -> Result<(), Galat> {
        self.kunci().execute("INSERT OR REPLACE INTO meta VALUES ('dicek', date('now', 'localtime'))", [])?;
        Ok(())
    }

    pub fn perlu_cek(&self, hari: u64) -> Result<bool, Galat> {
        Ok(self.kunci().query_row(
            "SELECT julianday('now', 'localtime') - julianday(nilai) >= ?1 FROM meta WHERE kunci = 'dicek'",
            [hari as i64], |r| r.get(0),
        )?)
    }

    /// Pakai angka baru untuk satu OS atau satu edisinya ("ubuntu:xfce").
    pub fn terapkan_sumber(&self, id: &str, ram: f64, disk: f64) -> Result<(), Galat> {
        let mut c = self.kunci();
        let t = c.transaction()?;
        let (os, edisi) = id.split_once(':').unwrap_or((id, ""));
        // Syarat tanpa desktop selalu terpisah, supaya nggak menurunkan syarat edisi lainnya
        if edisi == "tanpa" {
            t.execute("UPDATE edisi SET data = json_set(data, '$.min', json((SELECT data -> '$.min' FROM os WHERE id = ?1)))
                       WHERE os_id = ?1 AND desktop_id = 'tanpa' AND json_type(data, '$.min') IS NULL", [os])?;
        }
        // Edisi yang belum punya "min" sendiri mengikuti distronya
        let punya: bool = t.query_row(
            "SELECT EXISTS (SELECT 1 FROM edisi WHERE os_id = ?1 AND desktop_id = ?2 AND json_type(data, '$.min') = 'object')",
            [os, edisi], |r| r.get(0),
        )?;
        if punya {
            t.execute("UPDATE edisi SET data = json_set(data, '$.min.ram', ?3, '$.min.disk', ?4) WHERE os_id = ?1 AND desktop_id = ?2", params![os, edisi, ram, disk])?;
        } else {
            t.execute("UPDATE os SET data = json_set(data, '$.min.ram', ?2, '$.min.disk', ?3) WHERE id = ?1", params![os, ram, disk])?;
        }
        t.execute("UPDATE sumber SET ram = ?2, disk = ?3, status = 'cocok', ram_baru = NULL, disk_baru = NULL,
                   dicek = date('now', 'localtime') WHERE id = ?1", params![id, ram, disk])?;
        t.execute("UPDATE os SET data = json_remove(data, '$.syaratDari') WHERE id = ?1", [os])?;
        t.commit()?;
        Ok(())
    }

    /// Gabungkan kolom yang berubah ke data game. Kolom lain dibiarkan.
    pub fn terapkan_game(&self, id: &str, ubah: &Value) -> Result<(), Galat> {
        self.kunci().execute(
            "UPDATE game SET data = json_patch(data, ?2), status_cek = 'cocok', catatan_cek = '' WHERE id = ?1",
            params![id, ubah.to_string()],
        )?;
        self.kunci().execute("UPDATE game SET ram = data ->> '$.ram', disk = data ->> '$.disk', lewat = data ->> '$.lewat' WHERE id = ?1", [id])?;
        Ok(())
    }

    pub fn tambah_game(&self, id: &str, data: &Value) -> Result<(), Galat> {
        self.kunci().execute(
            "INSERT INTO game (id, urut, ram, disk, lewat, data) SELECT ?1, max(urut) + 1, ?2, ?3, ?4, ?5 FROM game",
            params![id, data["ram"].as_f64(), data["disk"].as_f64(), teks(data, "lewat")?, data.to_string()],
        )?;
        Ok(())
    }

    /// Seri baru ditaruh paling atas di keluarganya, seperti yang lain: terbaru dulu.
    pub fn tambah_prosesor(&self, id: &str, data: &Value) -> Result<(), Galat> {
        let keluarga = id.split(':').next().unwrap_or("");
        self.kunci().execute(
            "INSERT INTO prosesor SELECT ?1, ?2, coalesce(min(urut), 0) - 1, ?3, 1 FROM prosesor WHERE keluarga = ?2",
            params![id, keluarga, data.to_string()],
        )?;
        Ok(())
    }

    pub fn tambah_grafis(&self, id: &str, data: &Value) -> Result<(), Galat> {
        // Setengah langkah di atas seri teratas kelompoknya, supaya kelompoknya tetap berkumpul
        self.kunci().execute(
            "INSERT INTO grafis SELECT ?1, coalesce((SELECT avg(urut) FROM (SELECT urut FROM grafis WHERE urut <= a.atas ORDER BY urut DESC LIMIT 2)), 0), ?2, 1
             FROM (SELECT min(urut) atas FROM grafis WHERE data ->> '$.grup' = ?3) a",
            params![id, data.to_string(), teks(data, "grup")?],
        )?;
        Ok(())
    }

    /// Data satu seri prosesor ("ryzen:9000") atau kelompok grafis ("rtx50").
    pub fn perangkat(&self, prosesor: bool, id: &str) -> Result<Option<Value>, Galat> {
        let sql = if prosesor { "SELECT data FROM prosesor WHERE id = ?1" } else { "SELECT data FROM grafis WHERE id = ?1" };
        let d: Option<String> = self.kunci().query_row(sql, [id], |r| r.get(0)).optional()?;
        Ok(d.map(|d| serde_json::from_str(&d)).transpose()?)
    }

    #[cfg(test)]
    pub fn lupakan_versi_perangkat(&self) {
        self.kunci().execute("DELETE FROM meta WHERE kunci = 'versi_perangkat'", []).unwrap();
    }

    pub fn ada_keluarga(&self, id: &str) -> Result<bool, Galat> {
        Ok(self.kunci().query_row("SELECT EXISTS (SELECT 1 FROM keluarga WHERE id = ?1)", [id], |r| r.get(0))?)
    }

    pub fn ada(&self, tabel_os: bool, id: &str) -> Result<bool, Galat> {
        let sql = if tabel_os {
            "SELECT EXISTS (SELECT 1 FROM os WHERE id = ?1 UNION SELECT 1 FROM edisi WHERE os_id || ':' || desktop_id = ?1)"
        } else {
            "SELECT EXISTS (SELECT 1 FROM game WHERE id = ?1)"
        };
        Ok(self.kunci().query_row(sql, [id], |r| r.get(0))?)
    }

    pub fn hari_ini(&self) -> Result<String, Galat> {
        Ok(self.kunci().query_row("SELECT date('now', 'localtime')", [], |r| r.get(0))?)
    }

    // ---------- OS dari usulan ----------

    pub fn data_os(&self, id: &str) -> Result<Option<Value>, Galat> {
        let d: Option<String> = self.kunci().query_row("SELECT data FROM os WHERE id = ?1", [id], |r| r.get(0)).optional()?;
        Ok(d.map(|d| serde_json::from_str(&d)).transpose()?)
    }

    pub fn simpan_os(&self, id: &str, data: &Value) -> Result<(), Galat> {
        self.kunci().execute("UPDATE os SET data = ?2 WHERE id = ?1", params![id, data.to_string()])?;
        Ok(())
    }

    pub fn daftar_desktop(&self) -> Result<Vec<String>, Galat> {
        let c = self.kunci();
        let mut s = c.prepare("SELECT id FROM desktop ORDER BY urut")?;
        let b = s.query_map([], |r| r.get(0))?;
        Ok(b.collect::<Result<_, _>>()?)
    }

    /// RAM dan disk minimum satu OS atau edisinya
    pub fn minimum(&self, id: &str) -> Result<(f64, f64), Galat> {
        let id = crate::distro::sasaran_sumber(id);
        let (os, edisi) = id.split_once(':').unwrap_or((&id, ""));
        Ok(self.kunci().query_row(
            "SELECT coalesce(e.data ->> '$.min.ram', o.data ->> '$.min.ram'), coalesce(e.data ->> '$.min.disk', o.data ->> '$.min.disk')
             FROM os o LEFT JOIN edisi e ON e.os_id = o.id AND e.desktop_id = ?2 WHERE o.id = ?1", [os, edisi], |r| Ok((r.get(0)?, r.get(1)?)))?)
    }

    /// Tambah satu edisi di urutan terakhir. false kalau OS-nya nggak ada atau edisinya sudah ada.
    pub fn tambah_edisi(&self, os: &str, desktop: &str, isi: &Value) -> Result<bool, Galat> {
        Ok(self.kunci().execute(
            "INSERT INTO edisi SELECT ?1, ?2, coalesce((SELECT max(urut) + 1 FROM edisi WHERE os_id = ?1), 0), ?3
             WHERE EXISTS (SELECT 1 FROM os WHERE id = ?1) AND NOT EXISTS (SELECT 1 FROM edisi WHERE os_id = ?1 AND desktop_id = ?2)",
            params![os, desktop, isi.to_string()])? > 0)
    }

    pub fn tambah_os(&self, id: &str, data: &Value, desktop: &[&str], nama: &str, sumber: &str) -> Result<(), Galat> {
        let mut c = self.kunci();
        let t = c.transaction()?;
        t.execute("INSERT INTO os SELECT ?1, max(urut) + 1, ?2 FROM os", params![id, data.to_string()])?;
        for (i, d) in desktop.iter().enumerate() {
            t.execute("INSERT INTO edisi VALUES (?1, ?2, ?3, '{}')", params![id, d, i as i64])?;
        }
        t.execute("INSERT OR REPLACE INTO sumber (id, nama, url, pola_ram, pola_disk, ram, disk, manual, status, dicek) VALUES (?1, ?2, ?3, '', '', ?4, ?5, 1, 'manual', date('now', 'localtime'))",
            params![id, nama, sumber, data["min"]["ram"].as_f64(), data["min"]["disk"].as_f64()])?;
        t.commit()?;
        Ok(())
    }

    /// Pindahkan isi data.db-wal ke data.db, supaya yang disalin sebagai cadangan lengkap
    pub fn rapatkan(&self) -> Result<(), Galat> {
        self.kunci().query_row("PRAGMA wal_checkpoint(TRUNCATE)", [], |_| Ok(()))?;
        Ok(())
    }

    /// Dibaca lagi dan ternyata nggak berubah
    pub fn sumber_dicek(&self, id: &str) -> Result<(), Galat> {
        self.kunci().execute("UPDATE sumber SET dicek = date('now', 'localtime') WHERE id = ?1", [id])?;
        Ok(())
    }

    /// Cuma lewat perintah pemilik. Yang bawaan dilindungi, karena bisa dipakai aturan di kode.
    pub fn hapus(&self, jenis: &str, id: &str) -> Result<(), Galat> {
        let mut c = self.kunci();
        let t = c.transaction()?;
        let n = match jenis {
            "os" => {
                let boleh: bool = t.query_row("SELECT EXISTS (SELECT 1 FROM os WHERE id = ?1 AND data ->> '$.ditambah')", [id], |r| r.get(0))?;
                let ada: bool = t.query_row("SELECT EXISTS (SELECT 1 FROM os WHERE id = ?1)", [id], |r| r.get(0))?;
                if ada && !boleh {
                    return Err("yang bisa dihapus cuma OS yang ditambahkan lewat usulan".into());
                }
                t.execute("DELETE FROM edisi WHERE os_id = ?1", [id])?;
                t.execute("DELETE FROM sumber WHERE id = ?1", [id])?;
                t.execute("DELETE FROM os WHERE id = ?1", [id])?
            }
            "game" => t.execute("DELETE FROM game WHERE id = ?1", [id])?,
            "aplikasi" => {
                if include_str!("../data/aplikasi.json").contains(&format!("\"id\": \"{id}\",\n  \"nama\"")) {
                    return Err("yang bisa dihapus cuma aplikasi yang ditambahkan lewat usulan".into());
                }
                t.execute("DELETE FROM aplikasi WHERE id = ?1", [id])?
            }
            "kebiasaan" => {
                if crate::distro::GUNA.contains(&id) {
                    return Err("kebiasaan dasar nggak bisa dihapus, karena dipakai hitungan. Minta AI menyembunyikannya".into());
                }
                t.execute("DELETE FROM kebiasaan WHERE id = ?1", [id])?
            }
            _ => return Err("yang bisa dihapus: os, game, aplikasi, atau kebiasaan".into()),
        };
        if n == 0 {
            return Err(format!("{jenis} \"{id}\" nggak ada").into());
        }
        t.commit()?;
        Ok(())
    }

    // ---------- Versi OS ----------

    pub fn daftar_os(&self) -> Result<Vec<Value>, Galat> {
        let c = self.kunci();
        let mut s = c.prepare("SELECT data FROM os ORDER BY urut")?;
        let baris = s.query_map([], |r| r.get::<_, String>(0))?;
        baris.map(|b| Ok(serde_json::from_str(&b?)?)).collect()
    }

    /// Simpan rilis terbaru. Kalau nomor versinya ganti, nama OS dan semua edisinya ikut.
    pub fn simpan_rilis(&self, os: &str, rilis: &Value) -> Result<(), Galat> {
        let mut c = self.kunci();
        let t = c.transaction()?;
        let baca = |s: String| serde_json::from_str::<Value>(&s);
        let mut data = baca(t.query_row("SELECT data FROM os WHERE id = ?1", [os], |r| r.get(0))?)?;
        let lama = data["rilis"]["versi"].as_str().unwrap_or("").to_string();
        let baru = teks(rilis, "versi")?.to_string();
        if let (Some(tujuan), Some(asal)) = (data["rilis"].as_object_mut(), rilis.as_object()) {
            tujuan.extend(asal.clone());
        }
        if lama != baru {
            ganti_versi(&mut data, &lama, &baru);
            // Ganti versi utama berarti syarat minimumnya perlu dilihat lagi
            if lama.split('.').next() != baru.split('.').next() && data.get("syaratDari").is_none() {
                data["syaratDari"] = json!(lama);
            }
            let edisi: Vec<(String, String)> = {
                let mut s = t.prepare("SELECT desktop_id, data FROM edisi WHERE os_id = ?1")?;
                let b = s.query_map([os], |r| Ok((r.get(0)?, r.get(1)?)))?;
                b.collect::<Result<_, _>>()?
            };
            for (d, isi) in edisi {
                let mut e = baca(isi)?;
                ganti_versi(&mut e, &lama, &baru);
                t.execute("UPDATE edisi SET data = ?3 WHERE os_id = ?1 AND desktop_id = ?2", params![os, d, e.to_string()])?;
            }
        }
        t.execute("UPDATE os SET data = ?2 WHERE id = ?1", params![os, data.to_string()])?;
        t.commit()?;
        Ok(())
    }

    // ---------- Usulan data (misalnya dari AI lewat MCP) ----------

    /// Usulan untuk sasaran yang sama menggantikan yang masih menunggu, jadi nggak menumpuk.
    /// Nomornya selalu baru, supaya yang disetujui pemilik pasti yang sudah dia baca.
    pub fn simpan_usulan(&self, u: &Usulan) -> Result<i64, Galat> {
        let mut c = self.kunci();
        let t = c.transaction()?;
        t.execute("UPDATE usulan SET status = 'diganti' WHERE status = 'menunggu' AND jenis = ?1 AND sasaran = ?2", params![u.jenis, u.sasaran])?;
        let antre: i64 = t.query_row("SELECT count(*) FROM usulan WHERE status = 'menunggu'", [], |r| r.get(0))?;
        if antre >= 200 {
            return Err("sudah ada 200 usulan yang menunggu, tinjau dulu".into());
        }
        t.execute("INSERT INTO usulan (jenis, sasaran, isi, sumber, alasan) VALUES (?1, ?2, ?3, ?4, ?5)",
            params![u.jenis, u.sasaran, u.isi.to_string(), u.sumber, u.alasan])?;
        let no = t.last_insert_rowid();
        t.commit()?;
        Ok(no)
    }

    pub fn usulan_ditolak(&self, jenis: &str, sasaran: &str) -> Result<Vec<(Value, String)>, Galat> {
        let c = self.kunci();
        let mut s = c.prepare("SELECT isi, sumber FROM usulan WHERE status = 'ditolak' AND jenis = ?1 AND sasaran = ?2")?;
        let b = s.query_map([jenis, sasaran], |r| Ok((r.get::<_, String>(0)?, r.get(1)?)))?;
        b.map(|b| {
            let (isi, sumber) = b?;
            Ok((serde_json::from_str(&isi)?, sumber))
        }).collect()
    }

    pub fn data_game(&self, id: &str) -> Result<Option<Value>, Galat> {
        let d: Option<String> = self.kunci().query_row("SELECT data FROM game WHERE id = ?1", [id], |r| r.get(0)).optional()?;
        Ok(d.map(|d| serde_json::from_str(&d)).transpose()?)
    }

    // ---------- Giliran pengecekan game di luar Steam ----------

    pub fn tandai_dicek(&self, game: &str, hasil: &str, catatan: &str) -> Result<(), Galat> {
        self.kunci().execute("INSERT OR REPLACE INTO dicek VALUES (?1, date('now', 'localtime'), ?2, ?3)", params![game, hasil, catatan])?;
        Ok(())
    }

    /// Game di luar Steam yang paling lama belum dicek. Yang usulannya masih menunggu dilewati,
    /// begitu juga yang dicek dalam 7 hari terakhir kecuali `semua`.
    pub fn giliran_cek(&self, jumlah: i64, semua: bool) -> Result<Vec<Value>, Galat> {
        let c = self.kunci();
        let mut s = c.prepare(
            "SELECT g.data, d.tanggal, d.hasil FROM game g LEFT JOIN dicek d ON d.game = g.id
             WHERE g.data ->> '$.steam' IS NULL AND NOT EXISTS (SELECT 1 FROM usulan u WHERE u.status = 'menunggu' AND u.sasaran = g.id)
               AND (?2 OR d.tanggal IS NULL OR d.tanggal <= date('now', 'localtime', '-7 days'))
             ORDER BY d.tanggal IS NOT NULL, d.tanggal, g.urut LIMIT ?1")?;
        let b = s.query_map(params![jumlah, semua], |r| Ok((r.get::<_, String>(0)?, r.get::<_, Option<String>>(1)?, r.get::<_, Option<String>>(2)?)))?;
        b.map(|b| {
            let (d, tanggal, hasil) = b?;
            let d: Value = serde_json::from_str(&d)?;
            Ok(json!({ "id": d["id"], "nama": d["nama"], "situs": situs_game(&d), "terakhir_dicek": tanggal, "hasil_terakhir": hasil }))
        }).collect()
    }

    pub fn usulan_menunggu(&self) -> Result<Vec<Usulan>, Galat> {
        let c = self.kunci();
        let mut s = c.prepare("SELECT no, jenis, sasaran, isi, sumber, alasan FROM usulan WHERE status = 'menunggu' ORDER BY no")?;
        let baris = s.query_map([], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get::<_, String>(3)?, r.get(4)?, r.get(5)?)))?;
        baris.map(|b| {
            let (no, jenis, sasaran, isi, sumber, alasan) = b?;
            Ok(Usulan { no, jenis, sasaran, isi: serde_json::from_str(&isi)?, sumber, alasan })
        }).collect()
    }

    pub fn tandai_usulan(&self, no: i64, status: &str) -> Result<(), Galat> {
        self.kunci().execute("UPDATE usulan SET status = ?2 WHERE no = ?1", params![no, status])?;
        Ok(())
    }

    /// Yang nggak bisa diselesaikan mesin sendiri, jadi perlu dibaca orang atau AI.
    pub fn perlu_ditinjau(&self) -> Result<Vec<Value>, Galat> {
        let c = self.kunci();
        let mut hasil = Vec::new();
        for sql in [
            "SELECT 'os', id, nama || ': ' || CASE status WHEN 'manual' THEN 'situsnya menolak dibaca program' WHEN 'berubah' THEN 'angka di situs beda dari data'
                 WHEN 'gagal' THEN 'situsnya nggak bisa dibuka' ELSE 'angkanya nggak ketemu di halaman' END, url
             FROM sumber WHERE status IN ('manual', 'berubah', 'gagal', 'tak_terbaca')
               -- yang harus dibaca manual cukup tiap tiga bulan
               AND NOT (status = 'manual' AND coalesce(dicek, '') > date('now', 'localtime', '-90 days'))",
            "SELECT 'os', id, 'versi utama baru, syarat minimumnya masih dari versi ' || (data ->> '$.syaratDari'), data ->> '$.situs' FROM os WHERE data ->> '$.syaratDari' IS NOT NULL",
            "SELECT 'game', id, (data ->> '$.nama') || ': ' || CASE WHEN coalesce(catatan_cek, '') <> '' THEN catatan_cek ELSE
                 'belum ada' || iif(data ->> '$.ram' IS NULL, ' ram', '') || iif(data ->> '$.disk' IS NULL, ' disk', '') || iif(coalesce(data ->> '$.gpu', '') = '', ' gpu', '') END, NULL
             FROM game WHERE coalesce(catatan_cek, '') <> '' OR data ->> '$.ram' IS NULL OR data ->> '$.disk' IS NULL OR coalesce(data ->> '$.gpu', '') = ''",
        ] {
            let mut s = c.prepare(sql)?;
            for b in s.query_map([], |r| Ok(json!({ "jenis": r.get::<_, String>(0)?, "id": r.get::<_, String>(1)?, "masalah": r.get::<_, String>(2)?, "situs": r.get::<_, Option<String>>(3)? })))? {
                hasil.push(b?);
            }
        }
        for x in hasil.iter_mut().filter(|x| x["jenis"] == "game") {
            let data: String = c.query_row("SELECT data FROM game WHERE id = ?1", [x["id"].as_str()], |r| r.get(0))?;
            x["situs"] = json!(situs_game(&serde_json::from_str(&data)?));
        }
        Ok(hasil)
    }

    // ---------- Hasil yang sengaja disimpan pengunjung ----------

    /// `None` kalau gudang hasil sudah penuh.
    pub fn simpan_hasil(&self, jawaban: &Value) -> Result<Option<String>, Galat> {
        let c = self.kunci();
        let banyak: i64 = c.query_row("SELECT count(*) FROM hasil", [], |r| r.get(0))?;
        if banyak >= 100_000 {
            return Ok(None);
        }
        for _ in 0..5 {
            let kode = kode_acak()?;
            if c.execute("INSERT OR IGNORE INTO hasil (kode, jawaban) VALUES (?1, ?2)", params![kode, jawaban.to_string()])? == 1 {
                return Ok(Some(kode));
            }
        }
        Err("gagal membuat kode yang unik".into())
    }

    pub fn ambil_hasil(&self, kode: &str) -> Result<Option<Value>, Galat> {
        let d: Option<String> = self.kunci().query_row("SELECT jawaban FROM hasil WHERE kode = ?1", [kode], |r| r.get(0)).optional()?;
        Ok(d.map(|t| serde_json::from_str(&t)).transpose()?)
    }

    /// Hasil yang umurnya lebih dari 180 hari dihapus.
    pub fn bersihkan_hasil(&self) -> Result<usize, Galat> {
        Ok(self.kunci().execute("DELETE FROM hasil WHERE dibuat < datetime('now', '-180 days')", [])?)
    }
}

/// Satu usulan perubahan data yang menunggu persetujuan.
pub struct Usulan {
    pub no: i64,
    pub jenis: String,
    pub sasaran: String,
    pub isi: Value,
    pub sumber: String,
    pub alasan: String,
}

/// Ganti nomor versi di kolom nama dan versi, cuma kalau berdiri sebagai satu kata.
fn ganti_versi(data: &mut Value, lama: &str, baru: &str) {
    for k in ["nama", "versi"] {
        if let Some(t) = data[k].as_str() {
            let hasil: Vec<&str> = t.split(' ').map(|kata| if kata == lama { baru } else { kata }).collect();
            data[k] = json!(hasil.join(" "));
        }
    }
}

fn larik(v: &Value) -> Result<&Vec<Value>, Galat> {
    v.as_array().ok_or_else(|| "data awal harus berupa larik".into())
}
fn objek(v: &Value) -> Result<&Map<String, Value>, Galat> {
    v.as_object().ok_or_else(|| "data awal harus berupa objek".into())
}
fn teks<'a>(v: &'a Value, k: &str) -> Result<&'a str, Galat> {
    v[k].as_str().ok_or_else(|| format!("kolom {k} kosong di data awal").into())
}

/// 8 huruf tanpa yang mirip (0/o, 1/l/i), cukup acak supaya nggak bisa ditebak berurutan.
fn kode_acak() -> Result<String, Galat> {
    const HURUF: &[u8; 32] = b"23456789abcdefghjkmnpqrstuvwxyz_";
    let mut b = [0u8; 8];
    getrandom::fill(&mut b).map_err(|e| e.to_string())?;
    Ok(b.iter().map(|x| HURUF[(x & 31) as usize] as char).collect())
}

/// Halaman resmi tempat syarat sebuah game ditulis. Database dari versi lama belum
/// menyimpannya, jadi cadangannya dibaca dari isi awal.
pub fn situs_game(data: &Value) -> Option<String> {
    if let Some(app) = data["steam"].as_u64() {
        return Some(format!("https://store.steampowered.com/app/{app}/"));
    }
    if let Some(s) = data["situs"].as_str() {
        return Some(s.into());
    }
    let awal: Value = serde_json::from_str(include_str!("../data/game.json")).ok()?;
    awal.as_array()?.iter().find(|g| g["id"] == data["id"])?["situs"].as_str().map(String::from)
}

/// Ambil cuma kolom yang dikenal, dengan ukuran yang wajar.
/// Nama perangkat dan OS yang sedang dipakai sengaja nggak ikut disimpan.
pub fn saring_jawaban(v: &Value) -> Option<Value> {
    let asal = v.as_object()?;
    let mut bersih = Map::new();
    for k in ["cpu", "gen", "gpu", "tipeDisk", "sikap", "gaya"] {
        let t = asal.get(k)?.as_str()?;
        if t.len() > 16 || !t.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-') {
            return None;
        }
        bersih.insert(k.into(), t.into());
    }
    // Kartu grafis kedua boleh nggak ada
    let kedua = asal.get("gpu2").and_then(Value::as_str).unwrap_or("");
    if kedua.len() > 16 || !kedua.bytes().all(|b| b.is_ascii_alphanumeric()) {
        return None;
    }
    bersih.insert("gpu2".into(), kedua.into());
    // Tautan dari versi lama belum menyebut tipe RAM
    if let Some(t) = asal.get("tipeRam").and_then(Value::as_str).filter(|t| t.len() <= 4 && t.bytes().all(|b| b.is_ascii_alphanumeric())) {
        bersih.insert("tipeRam".into(), t.into());
    }
    for k in ["ram", "disk", "level"] {
        let n = asal.get(k)?.as_f64().filter(|n| (0.0..=100_000.0).contains(n))?;
        bersih.insert(k.into(), json!(n));
    }
    bersih.insert("saklar32".into(), json!(asal.get("saklar32").and_then(Value::as_bool).unwrap_or(false)));
    for k in ["guna", "wajib", "game"] {
        let m = asal.get(k)?.as_object().filter(|m| m.len() <= 80)?;
        for (id, n) in m {
            if id.len() > 16 || !id.bytes().all(|b| b.is_ascii_alphanumeric()) || n.as_u64().is_none_or(|n| n > 3) {
                return None;
            }
        }
        bersih.insert(k.into(), Value::Object(m.clone()));
    }
    // Isian spek yang belum diketahui, supaya tautannya nggak memperlihatkan perkiraan seolah pasti
    if let Some(a) = asal.get("belum").and_then(Value::as_array) {
        let belum: Vec<&str> = ["cpu", "gpu", "ram", "disk"].into_iter().filter(|f| a.iter().any(|v| v == f)).collect();
        bersih.insert("belum".into(), json!(belum));
    }
    Some(Value::Object(bersih))
}

#[cfg(test)]
mod tes {
    use super::*;

    fn contoh() -> Value {
        json!({ "cpu": "ryzen", "gen": "2000u", "gpu": "vega", "tipeDisk": "ssd", "sikap": "ganti", "gaya": "bebas", "ram": 8, "disk": 512, "level": 1,
                "guna": { "web": 3 }, "wajib": {}, "game": { "genshin": 2 }, "namaCpu": "rahasia" })
    }

    #[test]
    fn jawaban_disaring() {
        let b = saring_jawaban(&contoh()).unwrap();
        assert!(b.get("namaCpu").is_none());
        for (k, v) in [("cpu", json!("<script>")), ("gpu2", json!("<b>")), ("ram", json!("8")), ("guna", json!({ "web": 9 })), ("game", json!({ "a b": 1 }))] {
            let mut x = contoh();
            x[k] = v;
            assert!(saring_jawaban(&x).is_none(), "{k} harusnya ditolak");
        }
        assert!(saring_jawaban(&json!([])).is_none());
    }

    #[test]
    fn data_awal_lengkap_dan_hasil_bisa_dibuka_lagi() {
        let g = Gudang::buka(":memory:").unwrap();
        let d = g.semua().unwrap();
        assert_eq!(d["os"].as_array().unwrap().len(), 14);
        assert_eq!(d["edisi"]["mint"].as_object().unwrap().keys().next().unwrap(), "cinnamon");
        let b = saring_jawaban(&contoh()).unwrap();
        let kode = g.simpan_hasil(&b).unwrap().unwrap();
        assert_eq!(g.ambil_hasil(&kode).unwrap().unwrap(), b);
        assert!(g.ambil_hasil("' OR 1=1 --").unwrap().is_none());
    }

    #[test]
    fn versi_baru_ikut_ke_semua_edisi() {
        let g = Gudang::buka(":memory:").unwrap();
        g.simpan_rilis("ubuntu", &json!({ "versi": "28.04", "tanggal": "2028-04-20", "habis": "2033-05-31", "poin": "28.04" })).unwrap();
        let d = g.semua().unwrap();
        let u = d["os"].as_array().unwrap().iter().find(|o| o["id"] == "ubuntu").unwrap();
        assert_eq!((u["nama"].as_str(), u["syaratDari"].as_str()), (Some("Ubuntu 28.04"), Some("26.04")));
        assert_eq!(d["edisi"]["ubuntu"]["kde"]["nama"], "Kubuntu 28.04");
        assert!(g.perlu_ditinjau().unwrap().iter().any(|x| x["id"] == "ubuntu"));
        g.terapkan_sumber("ubuntu:gnome", 6.0, 25.0).unwrap();
        assert!(!g.perlu_ditinjau().unwrap().iter().any(|x| x["id"] == "ubuntu"));
        // Rilis poin nggak membuat syaratnya dianggap usang
        g.simpan_rilis("mint", &json!({ "versi": "27.1", "tanggal": "2027-07-01" })).unwrap();
        let m = g.daftar_os().unwrap().into_iter().find(|o| o["id"] == "mint").unwrap();
        assert_eq!(m["nama"], "Linux Mint 27.1");
        assert!(m.get("syaratDari").is_none());
    }

    #[test]
    fn angka_baru_masuk_ke_tempat_yang_benar() {
        let g = Gudang::buka(":memory:").unwrap();
        g.terapkan_sumber("ubuntu:xfce", 3.0, 21.0).unwrap();   // edisi dengan syarat sendiri
        g.terapkan_sumber("ubuntu:gnome", 7.0, 26.0).unwrap();  // ikut distronya
        let d = g.semua().unwrap();
        assert_eq!(d["edisi"]["ubuntu"]["xfce"]["min"]["ram"], 3.0);
        let u = d["os"].as_array().unwrap().iter().find(|o| o["id"] == "ubuntu").unwrap();
        assert_eq!((u["min"]["ram"].as_f64(), u["min"]["disk"].as_f64()), (Some(7.0), Some(26.0)));
    }
}
