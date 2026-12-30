//! Membandingkan angka di database dengan halaman resminya.
//!
//! Halaman orang bisa berubah susunan kapan saja, jadi angkanya bisa salah
//! terbaca. Karena itu pengecekan harian baru memakai angka baru kalau:
//!   1. nilainya masuk akal (paling kecil setengah, paling besar dua kali data lama), dan
//!   2. angka yang sama terbaca di dua pengecekan berturut-turut.
//! Sisanya ditandai di database dan menunggu `cek --terapkan`.

use std::{collections::HashMap, thread::sleep, time::Duration};

use regex::Regex;
use serde_json::{json, Value};
use ureq::tls::{RootCerts, TlsConfig};

use crate::{db::Gudang, Galat};

const TRACKER: &str = "https://raw.githubusercontent.com/AreWeAntiCheatYet/AreWeAntiCheatYet/HEAD/games.json";
/// Jeda antar permintaan supaya nggak membebani situs orang.
const JEDA: Duration = Duration::from_millis(500);

#[derive(Clone, Copy, PartialEq)]
pub enum Mode { Lapor, Terapkan, Otomatis }

fn masuk_akal(lama: f64, baru: f64) -> bool {
    baru >= lama / 2.0 && baru <= lama * 2.0
}

pub fn jalankan(g: &Gudang, mode: Mode) -> Result<(), Galat> {
    let agen: ureq::Agent = ureq::Agent::config_builder()
        .timeout_global(Some(Duration::from_secs(30)))
        .user_agent("pasang-os-apa/1.0 (cek syarat OS mingguan)")
        .http_status_as_error(false)
        .tls_config(TlsConfig::builder().root_certs(RootCerts::PlatformVerifier).build())
        .build()
        .into();

    let mut terbaca = 0;
    println!("== Syarat OS ==");
    for s in g.daftar_sumber()? {
        if s.manual {
            println!("  manual     {:22} {}", s.nama, s.url);
            g.catat_sumber(&s.id, "manual", None, None)?;
            continue;
        }
        let (status, ram, disk) = match ambil(&agen, &s.url) {
            Ok(html) => {
                let t = ke_teks(&html);
                let (ram, disk) = (cari_gb(&s.pola_ram, &t)?, cari_gb(&s.pola_disk, &t)?);
                match (ram, disk) {
                    (Some(r), Some(d)) if sama(r, s.ram) && sama(d, s.disk) => ("cocok", ram, disk),
                    (Some(_), Some(_)) => ("berubah", ram, disk),
                    _ => ("tak_terbaca", ram, disk),
                }
            }
            Err(e) => {
                eprintln!("  {}: {e}", s.nama);
                ("gagal", None, None)
            }
        };
        if matches!(status, "cocok" | "berubah") {
            terbaca += 1;
        }
        g.catat_sumber(&s.id, status, ram, disk)?;
        println!("  {status:10} {:22} data {}/{} GB, situs {}/{} GB", s.nama, s.ram, s.disk, tulis(ram), tulis(disk));
        if let ("berubah", Some(r), Some(d)) = (status, ram, disk) {
            let yakin = s.kemarin.is_some_and(|(kr, kd)| sama(r, kr) && sama(d, kd)) && masuk_akal(s.ram, r) && masuk_akal(s.disk, d);
            if mode == Mode::Terapkan || (mode == Mode::Otomatis && yakin) {
                g.terapkan_sumber(&s.id, r, d)?;
                println!("             -> angka baru dipakai");
            } else if mode == Mode::Otomatis {
                let jauh = !masuk_akal(s.ram, r) || !masuk_akal(s.disk, d);
                println!("             -> {}", if jauh { "terlalu jauh dari data lama, periksa lalu jalankan cek --terapkan" } else { "ditunda, tunggu terbaca sama sekali lagi" });
            }
        }
        sleep(JEDA);
    }

    println!("== Versi OS ==");
    let hari_ini = g.hari_ini()?;
    for os in g.daftar_os()? {
        let (Some(id), Some(produk)) = (os["id"].as_str(), os["rilis"]["produk"].as_str()) else { continue };
        let lama = &os["rilis"];
        let baru = ambil(&agen, &format!("https://endoflife.date/api/v1/products/{produk}/"))
            .and_then(|t| Ok(serde_json::from_str::<Value>(&t)?))
            .map(|v| rilis_terbaru(&v, produk, lama["lts"].as_bool().unwrap_or(false), &hari_ini));
        match baru {
            Ok(Some(r)) => {
                let ganti = r["versi"] != lama["versi"];
                // Data yang mundur berarti sumbernya bermasalah, jadi diabaikan
                if ganti && r["tanggal"].as_str() < lama["tanggal"].as_str() {
                    println!("  aneh       {id:14} situs menulis {}, data {}", r["versi"], lama["versi"]);
                } else {
                    println!("  {:10} {id:14} {}{}", if ganti { "baru" } else { "cocok" }, r["poin"].as_str().unwrap_or("?"), if ganti { format!(" (tadinya {})", lama["versi"]) } else { String::new() });
                    if mode != Mode::Lapor {
                        g.simpan_rilis(id, &r)?;
                    }
                }
            }
            Ok(None) => println!("  ?          {id:14} rilisnya nggak ketemu"),
            Err(e) => println!("  gagal      {id:14} {e}"),
        }
        sleep(JEDA);
    }

    println!("== Game ==");
    let tracker: HashMap<String, String> = match ambil(&agen, TRACKER).and_then(|t| Ok(serde_json::from_str::<Value>(&t)?)) {
        Ok(v) => v.as_array().into_iter().flatten()
            .filter_map(|x| Some((x["name"].as_str()?.to_string(), x["status"].as_str()?.to_string()))).collect(),
        Err(e) => {
            eprintln!("  Tracker anti-cheat nggak terbaca: {e}");
            HashMap::new()
        }
    };
    // Tanpa tracker, catatan kemarin dibiarkan supaya tanda perubahan nggak hilang
    let daftar = if tracker.is_empty() { Vec::new() } else { g.daftar_game()? };
    let (mut cocok, mut beda) = (0, 0);
    for x in daftar {
        let nama = x.data["nama"].as_str().unwrap_or(&x.id);
        let mut catatan = Vec::new();
        if let (Some(a), Some(lama)) = (x.data["aac"].as_str(), x.data["aacStatus"].as_str()) {
            if let Some(baru) = tracker.get(a).filter(|b| *b != lama) {
                catatan.push(format!("anti-cheat {lama} jadi {baru}"));
            }
        }
        let mut ubah = json!({});
        let mut wajar = true;
        if let Some(app) = x.data["steam"].as_u64() {
            match syarat_steam(&agen, app) {
                Ok(baru) => (ubah, wajar) = bandingkan(&x.data, &baru, &mut catatan),
                Err(e) => catatan.push(format!("Steam nggak terbaca: {e}")),
            }
            sleep(JEDA);
        }
        if catatan.is_empty() {
            cocok += 1;
            g.catat_game(&x.id, "cocok", "")?;
            continue;
        }
        beda += 1;
        let c = catatan.join(", ");
        println!("  periksa    {nama:28} {c}");
        g.catat_game(&x.id, "berubah", &c)?;
        let yakin = x.kemarin == c && wajar;
        if ubah.as_object().is_some_and(|u| !u.is_empty()) && (mode == Mode::Terapkan || (mode == Mode::Otomatis && yakin)) {
            g.terapkan_game(&x.id, &ubah)?;
            println!("             -> syarat baru dipakai");
            // Perubahan anti-cheat tetap ditandai, karena perlu keputusan orang
            if let Some(ac) = catatan.iter().find(|c| c.starts_with("anti-cheat")) {
                g.catat_game(&x.id, "berubah", ac)?;
            }
        }
    }
    println!("  {cocok} game cocok, {beda} perlu dilihat");
    // Internet mati bukan berarti datanya sudah dicek
    if terbaca == 0 {
        return Err("nggak ada satu pun situs yang terbaca, tanggal pengecekan nggak diubah".into());
    }
    g.selesai_cek()
}

fn ambil(agen: &ureq::Agent, url: &str) -> Result<String, Galat> {
    let mut r = agen.get(url).call()?;
    if !r.status().is_success() {
        return Err(format!("situs menjawab {}", r.status().as_u16()).into());
    }
    Ok(r.body_mut().with_config().limit(5 * 1024 * 1024).read_to_string()?)
}

/// Syarat minimum dan yang disarankan di Steam.
fn syarat_steam(agen: &ureq::Agent, app: u64) -> Result<Value, Galat> {
    let v: Value = serde_json::from_str(&ambil(agen, &format!("https://store.steampowered.com/api/appdetails?appids={app}&l=english"))?)?;
    let s = &v[app.to_string()]["data"]["pc_requirements"];
    let mut hasil = baca_syarat(s["minimum"].as_str().ok_or("syaratnya kosong")?)?;
    hasil["saran"] = baca_syarat(s["recommended"].as_str().unwrap_or(""))?;
    Ok(hasil)
}

/// "<li><strong>Memory:</strong> 8 GB RAM" dan seterusnya jadi { ram, disk, cpu, gpu }.
/// Kolom yang nggak ketemu nggak ditulis.
fn baca_syarat(html: &str) -> Result<Value, Galat> {
    // Tag diganti tanda yang nggak mungkin ada di teksnya. Sebagian game memakai | di antara nama kartu.
    let t = Regex::new(r"<[^>]+>")?.replace_all(html, "\u{1}").into_owned();
    let mut h = json!({});
    for (k, label) in [("ram", "Memory"), ("disk", "(?:Storage|Hard Drive(?: Space)?|Hard Disk Space)")] {
        if let Some(n) = cari_gb(&format!(r"{label}:[\x01\s]*(\d+(?:\.\d+)?)\s*(GB|MB)"), &t)? {
            h[k] = json!((n * 100.0).round() / 100.0);
        }
    }
    if Regex::new(r"(?i)\bSSD(?: (?:is|drive|storage|space|installation))* \(?required|requires? (?:an? )?SSD\b")?.is_match(&t) {
        h["ssd"] = json!(true);
    }
    for (k, label) in [("cpu", "Processor"), ("gpu", "(?:Graphics|Video Card)")] {
        if let Some(m) = Regex::new(&format!(r"{label}:[\x01\s]*(?:{label}:\s*)?([^\x01]+)"))?.captures(&t) {
            let isi = rapikan(&m[1]);
            if !isi.is_empty() {
                h[k] = json!(isi);
            }
        }
    }
    Ok(h)
}

/// Teks dari luar dibersihkan sebelum disimpan: tanpa tanda yang berarti di HTML, dan dibatasi panjangnya.
pub fn rapikan(t: &str) -> String {
    let t = t.replace("&amp;", "&").replace("&nbsp;", " ").replace("&reg;", " ").replace("&trade;", " ").replace('&', " dan ").replace(['\u{ae}', '\u{2122}', '\u{a9}'], " ");
    let t: String = t.chars().filter(|c| !matches!(c, '<' | '>' | '"' | '`') && !c.is_control()).collect();
    let t = t.split_whitespace().collect::<Vec<_>>().join(" ");
    let t: String = t.trim_matches([' ', ',', '.', ';', '-']).chars().take(160).collect();
    t.trim().to_string()
}

/// Kumpulkan kolom yang beda. Nilai kedua `false` kalau ada angka yang berubahnya nggak masuk akal.
fn bandingkan(data: &Value, baru: &Value, catatan: &mut Vec<String>) -> (Value, bool) {
    let (mut ubah, mut wajar) = (json!({}), true);
    let mut bagian = |lama: &Value, baru: &Value, awalan: &str| {
        let mut u = json!({});
        for (k, nama) in [("ram", "RAM"), ("disk", "disk"), ("cpu", "prosesor"), ("gpu", "grafis")] {
            match (&lama[k], &baru[k]) {
                (_, Value::Null) => continue,
                (Value::Number(l), Value::Number(b)) => {
                    let (l, b) = (l.as_f64().unwrap_or(0.0), b.as_f64().unwrap_or(0.0));
                    if sama(b, l) {
                        continue;
                    }
                    wajar &= masuk_akal(l, b);
                    catatan.push(format!("{awalan}{nama} {l} jadi {b} GB"));
                }
                (l, b) if l == b => continue,
                (_, b) => catatan.push(format!("{awalan}{nama} jadi {b}")),
            }
            u[k] = baru[k].clone();
        }
        u
    };
    let utama = bagian(data, baru, "");
    let saran = bagian(&data["saran"], &baru["saran"], "saran ");
    if let (Value::Object(u), Value::Object(t)) = (utama, &mut ubah) {
        t.extend(u);
    }
    if saran.as_object().is_some_and(|s| !s.is_empty()) {
        ubah["saran"] = saran;
    }
    if baru["ssd"] == true && data["ssd"] != true {
        catatan.push("wajib SSD".into());
        ubah["ssd"] = json!(true);
    }
    (ubah, wajar)
}

/// Rilis stabil paling baru yang tanggalnya sudah lewat.
fn rilis_terbaru(v: &Value, produk: &str, lts: bool, hari_ini: &str) -> Option<Value> {
    let versi = |r: &Value| -> Option<String> {
        let n = r["name"].as_str()?;
        if produk == "windows" {
            return Some(n.strip_prefix("11-")?.strip_suffix("-w")?.to_ascii_uppercase());
        }
        n.bytes().all(|b| b.is_ascii_digit() || b == b'.').then(|| n.to_string())
    };
    v["result"]["releases"].as_array()?.iter()
        .filter(|r| versi(r).is_some() && (!lts || r["isLts"] == true) && r["releaseDate"].as_str().is_some_and(|t| t <= hari_ini))
        .max_by_key(|r| r["releaseDate"].as_str())
        .map(|r| {
            let n = versi(r).unwrap_or_default();
            // Windows menulis nomor build di sini, jadi cuma dipakai kalau memang lanjutan versinya
            let poin = r["latest"]["name"].as_str().filter(|p| p.starts_with(&n)).unwrap_or(&n).to_string();
            json!({ "versi": n, "tanggal": r["releaseDate"], "habis": r["eolFrom"], "poin": poin })
        })
}

/// Buang tag HTML dan rapikan spasi, supaya polanya cukup melihat kalimatnya.
fn ke_teks(html: &str) -> String {
    let buang = |pola: &str, t: &str| Regex::new(pola).map(|r| r.replace_all(t, " ").into_owned()).unwrap_or_else(|_| t.into());
    let t = buang(r"(?is)<script[^>]*>.*?</script>|<style[^>]*>.*?</style>", html);
    let t = buang(r"(?s)<[^>]+>", &t);
    let t = t.replace("&nbsp;", " ").replace("&#160;", " ").replace("&ndash;", "–").replace("&#8211;", "–").replace("&amp;", "&");
    buang(r"[\s\u{a0}]+", &t)
}

/// Kelompok 1 berisi angka, kelompok 2 (kalau ada) satuannya.
fn cari_gb(pola: &str, t: &str) -> Result<Option<f64>, Galat> {
    let Some(m) = Regex::new(&format!("(?i){pola}"))?.captures(t) else { return Ok(None) };
    let n: f64 = m[1].parse()?;
    let mega = m.get(2).is_some_and(|s| s.as_str().to_ascii_uppercase().starts_with('M'));
    Ok(Some(if mega { n / 1024.0 } else { n }))
}

/// 500 MB dan 1 GB dianggap sama: data disk game dibulatkan ke atas.
fn sama(baru: f64, lama: f64) -> bool {
    (baru - lama).abs() < 0.05 || (baru < 1.0 && lama == 1.0)
}

fn tulis(n: Option<f64>) -> String {
    n.map_or("?".into(), |n| n.to_string())
}

#[cfg(test)]
mod tes {
    use super::*;

    #[test]
    fn syarat_steam_terbaca() {
        let h = baca_syarat("<strong>Minimum:</strong><ul><li><strong>Processor:</strong> Intel\u{ae} Core\u{2122} i5-8400 <br></li><li><strong>Memory:</strong> 12 GB RAM<br></li><li><strong>Graphics:</strong> GTX 1060 &amp; RX 580</li><li><strong>Storage:</strong> 500 MB available</li></ul>").unwrap();
        assert_eq!(h, json!({ "ram": 12.0, "disk": 0.49, "cpu": "Intel Core i5-8400", "gpu": "GTX 1060 dan RX 580" }));
        let mut c = Vec::new();
        let lama = json!({ "ram": 8, "disk": 1, "cpu": "Intel Core i5-8400", "gpu": "GTX 1060 dan RX 580", "saran": {} });
        let (ubah, wajar) = bandingkan(&lama, &h, &mut c);
        assert_eq!((ubah, wajar, c), (json!({ "ram": 12.0 }), true, vec!["RAM 8 jadi 12 GB".to_string()]));
        assert_eq!(baca_syarat("<strong>Additional Notes:</strong> SSD required").unwrap(), json!({ "ssd": true }));
        assert_eq!(baca_syarat("<strong>Graphics:</strong> Graphics: GTX 660 (2 GB) | HD 7870<br><strong>Hard Drive Space:</strong> 20 GB").unwrap(), json!({ "disk": 20.0, "gpu": "GTX 660 (2 GB) | HD 7870" }));
        for bukan in ["SSD recommended, TPM required", "SSD not required", "Requires a 64-bit processor, SSD recommended"] {
            assert_eq!(baca_syarat(bukan).unwrap(), json!({}), "{bukan}");
        }
    }

    #[test]
    fn rilis_yang_dipilih_benar() {
        let v = json!({ "result": { "releases": [
            { "name": "28.10", "releaseDate": "2028-10-12", "isLts": false, "eolFrom": "2029-07-12", "latest": { "name": "28.10" } },
            { "name": "28.04", "releaseDate": "2028-04-20", "isLts": true, "eolFrom": "2033-05-31", "latest": { "name": "28.04.1" } },
            { "name": "lmde8", "releaseDate": "2028-11-01", "isLts": true, "eolFrom": null, "latest": null } ] } });
        assert_eq!(rilis_terbaru(&v, "ubuntu", true, "2028-12-01").unwrap()["poin"], "28.04.1");
        assert_eq!(rilis_terbaru(&v, "ubuntu", false, "2028-12-01").unwrap()["versi"], "28.10");
        assert!(rilis_terbaru(&v, "ubuntu", true, "2028-04-01").is_none());
        let w = json!({ "result": { "releases": [{ "name": "11-26h2-e", "releaseDate": "2026-09-29" }, { "name": "11-26h2-w", "releaseDate": "2026-09-29", "latest": { "name": "10.0.26300" } }] } });
        assert_eq!(rilis_terbaru(&w, "windows", false, "2026-12-29").unwrap()["poin"], "26H2");
    }

    #[test]
    fn angka_aneh_ditolak() {
        assert!(masuk_akal(4.0, 6.0) && masuk_akal(20.0, 25.0));
        assert!(!masuk_akal(4.0, 64.0) && !masuk_akal(25.0, 2.0));
    }

    #[test]
    fn angka_terbaca_dari_html() {
        let t = ke_teks("<style>1 GB</style><p>a minimum of <b>512&nbsp;MiB</b>\n RAM</p>");
        assert_eq!(cari_gb(r"minimum of (\d+)\s*(GB|MiB) RAM", &t).unwrap(), Some(0.5));
        assert_eq!(cari_gb(r"disk (\d+)", &t).unwrap(), None);
    }
}
