//! Memeriksa usulan soal OS: mengubah yang ada, atau menambah distro baru.
//!
//! Nilai kecocokan (0 sampai 10 per kebiasaan) langsung menentukan rekomendasi. Karena itu distro baru
//! mewarisi nilai distro yang paling mirip, dan pengusul cuma boleh menggesernya paling jauh 2.

use serde_json::{json, Map, Value};

use crate::{db::Gudang, rapi, usulan::{alamat_sah, kalimat}, Galat};

pub const GUNA: [&str; 8] = ["web", "kantor", "koding", "game", "desain", "server", "keluarga", "keamanan"];
const GESER: f64 = 2.0;
const KONDISI: [&str; 6] = ["vulkan", "quadcore", "avx2", "driverlama", "bisawin11", "terlalutua"];
const UMUM: [&str; 13] = ["khas", "kini", "ram", "disk", "situs", "sip", "catat", "tambahan", "level", "live", "nvidia", "warna", "guna"];
const BARU: [&str; 14] = ["nama", "mirip", "desktop", "rolling", "versi", "tanggal", "habis", "produk", "khusus", "era", "ssd", "bisa32bit", "perkiraan", "kernelLama"];
const UBAH: [&str; 1] = ["tambahDesktop"];

/// "Kali-Linux" jadi "kali"
pub fn rapikan_id(id: &str) -> String {
    let t: String = id.to_lowercase().chars().filter(char::is_ascii_alphanumeric).collect();
    t.strip_suffix("linux").filter(|s| s.len() >= 2).map(String::from).unwrap_or(t)
}

/// Desktop yang ditulis dengan nama lengkap, atau satu teks dipisah koma. Yang nggak ada di web ini dilewati.
fn daftar_desktop(g: &Gudang, v: &Value) -> Result<Vec<String>, Galat> {
    let tulis: Vec<String> = match v {
        Value::String(t) => t.split([',', '/']).map(String::from).collect(),
        Value::Array(a) => a.iter().filter_map(Value::as_str).map(String::from).collect(),
        _ => vec![],
    };
    let ada = g.daftar_desktop()?;
    let mut kenal: Vec<String> = Vec::new();
    for t in tulis {
        let t = t.trim().to_lowercase();
        let kata = match t.split([' ', '-']).next().unwrap_or("") {
            "plasma" => "kde",
            "headless" | "server" | "none" | "no" | "minimal" => "tanpa",
            k => k,
        };
        if ada.iter().any(|d| d == kata) && !kenal.iter().any(|d| d == kata) {
            kenal.push(kata.into());
        }
    }
    Ok(kenal)
}

/// Distro baru: yang maksudnya jelas dibetulkan, bukan ditolak
fn rapikan(g: &Gudang, isi: &Map<String, Value>) -> Result<Map<String, Value>, Galat> {
    let mut m = isi.clone();
    if let Some(d) = isi.get("desktop").map(|v| daftar_desktop(g, v)).transpose()?.filter(|d| !d.is_empty()) {
        m.insert("desktop".into(), json!(d));
    }
    if isi.get("rolling") == Some(&json!(true)) {
        for k in ["versi", "tanggal", "habis", "produk"] {
            m.remove(k);
        }
    }
    match isi.get("khusus").and_then(Value::as_str).map(str::to_lowercase) {
        Some(k) if k.contains("aman") || k.contains("secur") => { m.insert("khusus".into(), json!("keamanan")); }
        Some(k) if k.is_empty() => { m.remove("khusus"); }
        _ => {}
    }
    if let Some(t) = isi.get("mirip").and_then(Value::as_str) {
        m.insert("mirip".into(), json!(t.trim().to_lowercase()));
    }
    // Cuma hiasan, jadi nggak perlu menggagalkan usulan
    for k in ["warna", "produk"] {
        if m.get(k).is_some_and(|v| kolom(g, k, v).is_err()) {
            m.remove(k);
        }
    }
    Ok(m)
}

fn tanggal_sah(t: &str) -> bool {
    let b = t.as_bytes();
    b.len() == 10 && b[4] == b'-' && b[7] == b'-' && b.iter().enumerate().all(|(i, c)| i == 4 || i == 7 || c.is_ascii_digit()) && ("01"..="12").contains(&&t[5..7]) && ("01"..="31").contains(&&t[8..])
}

fn kolom(g: &Gudang, k: &str, v: &Value) -> Result<Value, Galat> {
    let salah = |s: &str| -> Galat { format!("kolom {k}: {s}").into() };
    let bulat = |a: i64, b: i64| v.as_i64().filter(|n| (a..=b).contains(n)).map(|n| json!(n)).ok_or_else(|| salah(&format!("harus angka bulat {a} sampai {b}")));
    let teks = || v.as_str().map(kalimat).ok_or_else(|| salah("harus teks"));
    match k {
        "ram" => v.as_f64().filter(|n| (0.1..=64.0).contains(n)).map(|n| json!(n)).ok_or_else(|| salah("harus angka dalam GB yang masuk akal")),
        "disk" => v.as_f64().filter(|n| (0.5..=500.0).contains(n)).map(|n| json!(n)).ok_or_else(|| salah("harus angka dalam GB yang masuk akal")),
        "situs" => v.as_str().filter(|u| alamat_sah(u)).map(|u| json!(u)).ok_or_else(|| salah("harus alamat https")),
        "level" => bulat(1, 3),
        "era" => bulat(1, 4),
        "nvidia" => bulat(-1, 1),
        "live" | "rolling" | "ssd" | "bisa32bit" | "perkiraan" | "kernelLama" => v.as_bool().map(|b| json!(b)).ok_or_else(|| salah("harus true atau false")),
        "warna" => v.as_str().filter(|w| w.len() == 7 && w.starts_with('#') && w[1..].bytes().all(|b| b.is_ascii_hexdigit())).map(|w| json!(w.to_ascii_lowercase())).ok_or_else(|| salah("harus kode warna seperti #35bf5c")),
        "tanggal" | "habis" => v.as_str().filter(|t| tanggal_sah(t)).map(|t| json!(t)).ok_or_else(|| salah("harus tanggal seperti 2026-12-30")),
        "produk" => v.as_str().filter(|p| (2..=30).contains(&p.len()) && p.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-')).map(|p| json!(p)).ok_or_else(|| salah("harus nama produk di alamat endoflife.date")),
        "khusus" => if v == "keamanan" { Ok(json!(v)) } else { Err(salah("cuma boleh keamanan, untuk distro pengujian keamanan")) },
        "desktop" | "tambahDesktop" => {
            let ada = g.daftar_desktop()?;
            let d: Vec<&str> = v.as_array().into_iter().flatten().filter_map(Value::as_str).collect();
            let kembar = d.iter().enumerate().any(|(i, x)| d[..i].contains(x));
            if d.is_empty() || d.len() > 12 || kembar || Some(d.len()) != v.as_array().map(Vec::len) || d.iter().any(|x| !ada.iter().any(|a| a == x)) {
                return Err(salah(&format!("harus daftar berisi id desktop, yang utama ditulis pertama. Yang ada: {}", ada.join(", "))));
            }
            Ok(json!(d))
        }
        "guna" => {
            let m = v.as_object().ok_or_else(|| salah("harus objek"))?;
            for (g, n) in m {
                if !GUNA.contains(&g.as_str()) || n.as_f64().is_none_or(|n| !(0.0..=10.0).contains(&n)) {
                    return Err(salah(&format!("isinya {} dengan angka 0 sampai 10", GUNA.join(", "))));
                }
            }
            Ok(v.clone())
        }
        // Catatan yang cuma muncul di mesin tertentu
        "khas" => {
            let mut h = Vec::new();
            for x in v.as_array().filter(|a| a.len() <= 6).ok_or_else(|| salah("harus daftar, paling banyak 6"))? {
                let jika = x["jika"].as_str().filter(|j| KONDISI.contains(j)).ok_or_else(|| salah(&format!("tiap isi butuh jika, salah satu dari {}", KONDISI.join(", "))))?;
                let t = x["teks"].as_str().map(kalimat).filter(|t| !t.is_empty()).ok_or_else(|| salah("tiap isi butuh teks"))?;
                if x["poin"].as_i64().map_or(!x["poin"].is_null(), |p| !(-20..=10).contains(&p)) {
                    return Err(salah("poin harus angka bulat -20 sampai 10"));
                }
                if let Some(k) = x.as_object().and_then(|o| o.keys().find(|k| !["jika", "teks", "label", "poin", "coret"].contains(&k.as_str()))) {
                    return Err(salah(&format!("isinya cuma jika, teks, label, poin, coret. Yang salah: {k}")));
                }
                let mut b = json!({ "jika": jika, "teks": t });
                if let Some(l) = x["label"].as_str() {
                    b["label"] = json!(kalimat(l));
                }
                if x["coret"] == true {
                    b["coret"] = json!(true);
                } else if !x["poin"].is_null() {
                    b["poin"] = x["poin"].clone();
                }
                h.push(b);
            }
            Ok(json!(h))
        }
        "versi" => {
            let t = teks()?;
            if t.is_empty() || t.len() > 12 || !t.starts_with(|c: char| c.is_ascii_digit()) || t.contains(' ') { Err(salah("harus nomor versi, misalnya 24.04")) } else { Ok(json!(t)) }
        }
        "nama" => {
            let t = teks()?;
            if (2..=24).contains(&t.chars().count()) { Ok(json!(t)) } else { Err(salah("harus 2 sampai 24 huruf, tanpa nomor versi")) }
        }
        _ => Ok(json!(teks()?)),
    }
}

/// Nilai yang boleh cuma sedikit beda dari patokannya
fn dekat(guna: &Value, patokan: &Value) -> Result<(), Galat> {
    for (k, n) in guna.as_object().into_iter().flatten() {
        let (n, p) = (n.as_f64().unwrap_or(0.0), patokan[k].as_f64().unwrap_or(5.0));
        if (n - p).abs() > GESER {
            return Err(format!("guna.{k}: patokannya {p}, jadi cuma boleh {} sampai {}. Nilai ini langsung menentukan rekomendasi", (p - GESER).max(0.0), (p + GESER).min(10.0)).into());
        }
    }
    Ok(())
}

pub fn periksa(g: &Gudang, jenis: &str, id: &str, isi: &Map<String, Value>) -> Result<Value, Galat> {
    let baru = jenis == "os_baru";
    let mut isi = if baru { rapikan(g, isi)? } else { isi.clone() };
    if let Some(d) = isi.get("tambahDesktop").map(|v| daftar_desktop(g, v)).transpose()?.filter(|d| !d.is_empty()) {
        isi.insert("tambahDesktop".into(), json!(d));
    }
    let isi = &isi;
    let mut h = json!({});
    let mut salah: Vec<String> = Vec::new();
    for (k, v) in isi {
        let khas: &[&str] = if baru { &BARU } else { &UBAH };
        let kenal = UMUM.contains(&k.as_str()) || khas.contains(&k.as_str());
        if !kenal {
            let boleh: Vec<&str> = UMUM.iter().chain(khas).copied().collect();
            salah.push(format!("kolom \"{k}\" nggak dikenal. Yang boleh: {}", boleh.join(", ")));
            continue;
        }
        match kolom(g, k, v) {
            Ok(v) => h[k] = v,
            Err(e) => salah.push(e.to_string()),
        }
    }
    if !baru {
        rapi::cek(salah)?;
        if id.contains(':') {
            if !g.ada(true, id)? {
                return Err(format!("edisi \"{id}\" nggak ada di database").into());
            }
            if h.as_object().is_some_and(|m| m.keys().any(|k| k != "ram" && k != "disk")) {
                return Err("untuk satu edisi, yang bisa diganti cuma ram dan disk".into());
            }
            return Ok(h);
        }
        let os = g.data_os(id)?.ok_or_else(|| format!("os \"{id}\" nggak ada di database. Untuk menambah, pakai jenis os_baru"))?;
        dekat(&h["guna"], &os["guna"])?;
        if let Some(d) = h["tambahDesktop"].as_array() {
            let mut sudah = Vec::new();
            for x in d.iter().filter_map(Value::as_str) {
                if g.ada(true, &format!("{id}:{x}"))? {
                    sudah.push(x);
                }
            }
            if os["jenis"] != "linux" || !os["khusus"].is_null() && os["khusus"] != "keamanan" {
                return Err("OS itu nggak punya pilihan desktop".into());
            }
            if !sudah.is_empty() {
                return Err(format!("edisi {} sudah ada di {id}", sudah.join(", ")).into());
            }
        }
        return Ok(h);
    }

    if !(2..=16).contains(&id.len()) || !id.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit()) || g.ada(true, id)? {
        salah.push(format!("id \"{id}\" sudah dipakai atau bentuknya salah. Harus 2 sampai 16 huruf kecil atau angka"));
    }
    let kurang: Vec<&str> = ["nama", "mirip", "situs", "ram", "disk", "level", "sip", "catat", "desktop"].into_iter().filter(|k| isi.get(*k).is_none_or(|v| v == "")).collect();
    if !kurang.is_empty() {
        salah.push(format!("kolom yang belum diisi: {}. Artinya ada di lihat_data id os", kurang.join(", ")));
    }
    let nama = h["nama"].as_str().unwrap_or("").to_lowercase();
    if g.daftar_os()?.iter().any(|o| o["nama"].as_str().is_some_and(|n| n.to_lowercase().split(' ').take(nama.split(' ').count()).eq(nama.split(' ')))) {
        salah.push("distro dengan nama itu sudah ada".into());
    }
    let mirip = h["mirip"].as_str().unwrap_or("");
    let patokan = g.data_os(mirip)?.filter(|o| o["jenis"] == "linux" && o["khusus"].is_null());
    match &patokan {
        // Yang kejauhan ditarik ke batasnya. Pemilik web melihat angka akhirnya di usulan.
        Some(p) => for (k, n) in h.get_mut("guna").and_then(Value::as_object_mut).into_iter().flatten() {
            let (asal, p) = (n.as_f64().unwrap_or(0.0), p["guna"][k].as_f64().unwrap_or(5.0));
            let batas = asal.clamp((p - GESER).max(0.0), (p + GESER).min(10.0));
            if batas != asal {
                *n = json!(batas);
            }
        },
        None if !mirip.is_empty() => salah.push("mirip harus id distro Linux desktop yang sudah ada, misalnya debian, arch, ubuntu, atau fedora".into()),
        None => {}
    }
    if h["rolling"] != true && ["versi", "tanggal"].iter().any(|k| !isi.contains_key(*k)) {
        salah.push("isi versi dan tanggal rilisnya, atau rolling true".into());
    }
    rapi::cek(salah)?;
    if h["warna"].is_null() {
        h["warna"] = json!("#3f5a6b");
    }
    Ok(h)
}

/// Dua warna bukit dari satu warna dasar
fn layar(warna: &str, bar: &str) -> Value {
    let ubah = |f: fn(f64) -> f64| -> String {
        let c = |i: usize| f(u8::from_str_radix(&warna[i..i + 2], 16).unwrap_or(0) as f64).clamp(0.0, 255.0) as u8;
        format!("#{:02x}{:02x}{:02x}", c(1), c(3), c(5))
    };
    json!({ "bg": warna, "a": ubah(|x| x + (255.0 - x) * 0.22), "b": ubah(|x| x * 0.58), "bar": bar })
}

pub fn sekarang(g: &Gudang, id: &str) -> Result<Value, Galat> {
    let (os, _) = id.split_once(':').unwrap_or((id, ""));
    let Some(d) = g.data_os(os)? else { return Ok(Value::Null) };
    let (ram, disk) = g.minimum(id)?;
    let mut h = json!({ "ram": ram, "disk": disk });
    if !id.contains(':') {
        for k in ["situs", "sip", "catat", "tambahan", "level", "live", "nvidia", "khas", "kini", "guna"] {
            h[k] = d[k].clone();
        }
        h["warna"] = d["layar"]["bg"].clone();
    }
    Ok(h)
}

pub fn terapkan(g: &Gudang, jenis: &str, id: &str, isi: &Value, sumber: &str) -> Result<(), Galat> {
    if jenis == "os" {
        if !isi["ram"].is_null() || !isi["disk"].is_null() {
            let (ram, disk) = g.minimum(id)?;
            g.terapkan_sumber(&sasaran_sumber(id), isi["ram"].as_f64().unwrap_or(ram), isi["disk"].as_f64().unwrap_or(disk))?;
        }
        if id.contains(':') {
            return Ok(());
        }
        let mut d = g.data_os(id)?.ok_or("OS-nya sudah nggak ada")?;
        for k in ["situs", "sip", "catat", "tambahan", "level", "live", "nvidia", "khas", "kini"] {
            if !isi[k].is_null() {
                d[k] = isi[k].clone();
            }
        }
        for (k, n) in isi["guna"].as_object().into_iter().flatten() {
            d["guna"][k] = n.clone();
        }
        if let Some(w) = isi["warna"].as_str() {
            d["layar"] = layar(w, d["layar"]["bar"].as_str().unwrap_or("bawah"));
        }
        g.simpan_os(id, &d)?;
        for x in isi["tambahDesktop"].as_array().into_iter().flatten().filter_map(Value::as_str) {
            g.tambah_edisi(id, x, &json!({}))?;
        }
        return Ok(());
    }
    let p = g.data_os(isi["mirip"].as_str().unwrap_or(""))?.ok_or("distro patokannya sudah nggak ada")?;
    let nama = isi["nama"].as_str().unwrap_or("");
    let rolling = isi["rolling"] == true;
    let mut guna = p["guna"].clone();
    for (k, n) in isi["guna"].as_object().into_iter().flatten() {
        guna[k] = n.clone();
    }
    if isi["khusus"] == "keamanan" {
        guna["keamanan"] = json!(10);
    }
    let atau = |k: &str, lain: Value| if isi[k].is_null() { lain } else { isi[k].clone() };
    let mut d = json!({
        "id": id, "nama": if rolling { nama.to_string() } else { format!("{nama} {}", isi["versi"].as_str().unwrap_or("")) }, "sebut": nama, "ditambah": true, "mirip": isi["mirip"],
        "versi": "", "jenis": "linux", "situs": isi["situs"],
        "min": { "ram": isi["ram"], "disk": isi["disk"], "era": atau("era", json!(1)), "bit32": isi["bisa32bit"] == true },
        "nyaman": p["nyaman"], "berat": p["berat"], "level": isi["level"], "nvidia": atau("nvidia", p["nvidia"].clone()), "guna": guna,
        "sip": isi["sip"], "catat": isi["catat"], "layar": layar(isi["warna"].as_str().unwrap_or("#50555c"), "bawah"),
        "live": atau("live", json!(true)), "tambahan": atau("tambahan", json!(""))
    });
    if rolling {
        d["rolling"] = json!(true);
    } else {
        d["rilis"] = json!({ "versi": isi["versi"], "tanggal": isi["tanggal"] });
        for k in ["habis", "produk"] {
            if !isi[k].is_null() {
                d["rilis"][k] = isi[k].clone();
            }
        }
    }
    for (dari, ke) in [("khas", "khas"), ("kini", "kini"), ("khusus", "khusus"), ("perkiraan", "perkiraan"), ("kernelLama", "kernelLama"), ("ssd", "wajibSsd")] {
        if !isi[dari].is_null() && isi[dari] != false {
            d[ke] = isi[dari].clone();
        }
    }
    let desktop: Vec<&str> = isi["desktop"].as_array().into_iter().flatten().filter_map(Value::as_str).collect();
    g.tambah_os(id, &d, &desktop, nama, sumber)
}

/// Halaman syarat Ubuntu dicatat per edisi, jadi "ubuntu" berarti edisi utamanya
pub fn sasaran_sumber(id: &str) -> String {
    if id == "ubuntu" { "ubuntu:gnome".into() } else { id.into() }
}

/// Untuk lihat_data id os
pub fn lihat(g: &Gudang) -> Result<Value, Galat> {
    let os: Vec<Value> = g.daftar_os()?.iter().map(|o| json!({ "id": o["id"], "nama": o["nama"], "level": o["level"], "guna": o["guna"], "khusus": o["khusus"] })).collect();
    Ok(json!({
        "cara": "Menambah distro: jenis os_baru, id huruf kecil dan angka, misalnya manjaro. mirip diisi id distro yang paling dekat (turunan Debian ke debian, turunan Arch yang gampang dipasang ke cachyos, turunan Ubuntu ke mint atau ubuntu). Nilai guna diwarisi dari situ, dan cuma boleh digeser paling jauh 2, jadi isi guna cuma kalau ada alasan jelas. era cuma diisi kalau distronya menolak prosesor 64-bit lama. desktop berisi edisi yang benar-benar disediakan distronya, yang utama pertama. Pakai tanpa kalau distronya resmi bisa dipasang tanpa desktop untuk server, dan taruh paling akhir kecuali distronya memang cuma untuk server. Untuk OS yang sudah ada, edisinya ditambah lewat jenis os dengan kolom tambahDesktop, lalu syaratnya sendiri lewat id seperti debian:tanpa. ram dan disk dari dokumentasi resminya. Kalau angka resminya memang nggak ada, isi perkiraan true. Distro pengujian keamanan seperti Kali dan Parrot wajib khusus keamanan. sip satu kalimat kelebihannya dan catat satu kalimat kekurangannya, bahasa Indonesia santai. warna satu warna khas distronya yang agak gelap. khas berisi catatan yang cuma muncul di mesin tertentu, dan cuma diisi kalau dokumentasinya memang menyebut: vulkan (grafis tanpa Vulkan 1.3), quadcore (prosesor lemah), avx2 (prosesor tanpa AVX2), driverlama (kartu NVIDIA seri lama), terlalutua (prosesor di bawah syarat umur). coret true kalau OS-nya memang nggak bisa dipasang di situ, selain itu poin -20 sampai 10. produk diisi kalau distronya ada di endoflife.date, supaya versinya diperbarui otomatis.",
        "desktop": g.daftar_desktop()?, "os": os
    }))
}

#[cfg(test)]
mod tes {
    use super::*;
    use crate::usulan::{ajukan, periksa as cek_usulan, perintah};

    #[test]
    fn distro_baru_mewarisi_nilai_dan_bisa_dihapus() {
        let g = Gudang::buka(":memory:").unwrap();
        let s = "https://www.kali.org/docs/installation/hard-disk-install/";
        let kirim = |jenis: &str, id: &str, isi: &Value| cek_usulan(&g, jenis, id, isi, s, "tes").and_then(|u| ajukan(&g, u, false));
        let terima = || perintah(&g, &["terima".into(), g.usulan_menunggu().unwrap()[0].no.to_string()]).unwrap();
        let kali = json!({ "nama": "Kali Linux", "mirip": "debian", "situs": "https://www.kali.org/get-kali/", "ram": 2, "disk": 20, "level": 3, "sip": "Alat uji keamanan sudah lengkap.", "catat": "Bukan buat harian.",
            "warna": "#2B3A67", "desktop": ["xfce", "gnome", "kde"], "rolling": true, "khusus": "keamanan" });
        for (k, v) in [("mirip", json!("win11")), ("mirip", json!("ubuntuserver")), ("desktop", json!(["aqua"])), ("guna", json!({ "web": 11 })), ("khusus", json!("server")),
                       ("sip", json!("")), ("nama", json!("Debian")), ("rolling", json!(false)), ("sql", json!(1)), ("situs", json!("javascript:1"))] {
            let mut x = kali.clone();
            x[k] = v.clone();
            assert!(kirim("os_baru", "kali", &x).is_err(), "{k} {v}");
        }
        assert!(kirim("os_baru", "debian", &kali).is_err());
        // Kesalahannya disebut semua sekaligus
        let e = kirim("os_baru", "kali", &json!({ "nama": "Kali Linux", "ram": "banyak", "sql": 1 })).unwrap_err().to_string();
        assert!(["kolom ram", "\"sql\"", "mirip, situs, disk, level", "rolling true"].iter().all(|t| e.contains(t)), "{e}");
        // Yang maksudnya jelas dirapikan
        let mut x = kali.clone();
        for (k, v) in [("ram", json!("2 GB")), ("desktop", json!("Xfce, GNOME, KDE Plasma, i3")), ("warna", json!("biru")), ("versi", json!("2026.4")), ("mirip", json!("Debian")), ("khusus", json!("security")), ("guna", json!({ "web": 10, "koding": 7 }))] {
            x[k] = v;
        }
        let u = cek_usulan(&g, "os_baru", "Kali-Linux", &x, s, "tes").unwrap();
        let web = g.data_os("debian").unwrap().unwrap()["guna"]["web"].as_f64().unwrap();
        assert_eq!((u.sasaran.as_str(), &u.isi["desktop"], &u.isi["ram"], &u.isi["versi"], &u.isi["khusus"]), ("kali", &json!(["xfce", "gnome", "kde"]), &json!(2.0), &Value::Null, &json!("keamanan")));
        assert_eq!(u.isi["guna"]["web"].as_f64().unwrap(), (web + 2.0).min(10.0));
        kirim("os_baru", "kali", &kali).unwrap();
        terima();
        let d = g.semua().unwrap();
        let o = d["os"].as_array().unwrap().iter().find(|o| o["id"] == "kali").unwrap();
        let debian = d["os"].as_array().unwrap().iter().find(|o| o["id"] == "debian").unwrap();
        assert_eq!((&o["guna"]["web"], &o["guna"]["keamanan"], &o["min"]["ram"], &o["layar"]["bg"]), (&debian["guna"]["web"], &json!(10), &json!(2.0), &json!("#2b3a67")));
        assert_eq!(d["edisi"]["kali"].as_object().unwrap().keys().collect::<Vec<_>>(), ["xfce", "gnome", "kde"]);
        assert_eq!(d["sumber"]["kali"]["url"], s);
        assert!(!g.perlu_ditinjau().unwrap().iter().any(|x| x["id"] == "kali"));

        // Mengubah OS yang ada
        assert!(kirim("os", "kali", &json!({ "guna": { "web": 10 } })).is_err());
        assert!(kirim("os", "ubuntu:kde", &json!({ "level": 2 })).is_err());
        kirim("os", "kali", &json!({ "ram": 3, "catat": "Khusus belajar.", "guna": { "koding": 7 } })).unwrap();
        terima();
        let o = g.data_os("kali").unwrap().unwrap();
        assert_eq!((&o["min"]["ram"], &o["min"]["disk"], &o["catat"], &o["guna"]["koding"]), (&json!(3.0), &json!(20.0), &json!("Khusus belajar."), &json!(7)));
        assert!(kirim("os", "kali", &json!({ "ram": 3, "disk": 20 })).unwrap().starts_with("Nggak ada"));

        // Edisi tanpa desktop punya syarat sendiri, dan nggak mengubah syarat distronya
        assert!(kirim("os", "debian", &json!({ "tambahDesktop": ["tanpa"] })).is_err() && kirim("os", "win11", &json!({ "tambahDesktop": ["kde"] })).is_err());
        kirim("os", "kali", &json!({ "tambahDesktop": "headless" })).unwrap();
        terima();
        kirim("os", "kali:tanpa", &json!({ "ram": 0.5, "disk": 2 })).unwrap();
        terima();
        assert_eq!((g.minimum("kali:tanpa").unwrap(), g.minimum("kali").unwrap(), g.minimum("debian:tanpa").unwrap()), ((0.5, 2.0), (3.0, 20.0), (0.5, 4.0)));

        // Versi dari distro berversi ikut diperbarui, dan yang bawaan nggak bisa dihapus
        let mut pop = kali.clone();
        for (k, v) in [("nama", json!("Pop!_OS")), ("mirip", json!("ubuntu")), ("rolling", json!(false)), ("versi", json!("24.04")), ("tanggal", json!("2025-12-11")), ("produk", json!("pop-os")), ("desktop", json!(["cosmic"])), ("khusus", Value::Null)] {
            if v.is_null() { pop.as_object_mut().unwrap().remove(k); } else { pop[k] = v; }
        }
        kirim("os_baru", "popos", &pop).unwrap();
        terima();
        g.simpan_rilis("popos", &json!({ "versi": "26.04", "tanggal": "2026-10-01" })).unwrap();
        assert_eq!(g.data_os("popos").unwrap().unwrap()["nama"], "Pop!_OS 26.04");
        assert!(perintah(&g, &["hapus".into(), "os".into(), "debian".into()]).is_err());
        perintah(&g, &["hapus".into(), "os".into(), "popos".into()]).unwrap();
        assert!(g.data_os("popos").unwrap().is_none() && g.semua().unwrap()["edisi"]["popos"].is_null());
        perintah(&g, &["hapus".into(), "game".into(), "genshin".into()]).unwrap();
        assert!(g.data_game("genshin").unwrap().is_none());
    }
}
