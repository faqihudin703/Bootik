//! Usulan perubahan data. Siapa pun yang mengusulkan (orang atau AI lewat MCP),
//! isinya diperiksa di sini dan baru masuk ke data setelah `usulan terima <nomor>`.

use serde_json::{json, Value};

use crate::{cek::rapikan, db::{Gudang, Usulan}, Galat};

const GRUP: [&str; 4] = ["Gacha", "Kompetitif", "Olahraga dan simulasi", "Santai dan petualangan"];
const LEWAT: [&str; 6] = ["native", "proton", "dwproton", "sober", "fortnite", "blokir"];

/// Periksa usulan mentah. Kolom yang nggak dikenal ditolak, bukan diabaikan,
/// supaya pengusulnya tahu ada yang salah.
pub fn periksa(g: &Gudang, jenis: &str, sasaran: &str, isi: &Value, sumber: &str, alasan: &str) -> Result<Usulan, Galat> {
    if !sumber.starts_with("https://") || sumber.len() > 300 || sumber.contains(['"', '<', '>', ' ']) {
        return Err("sumber harus alamat https halaman tempat datanya diambil".into());
    }
    let asal = isi.as_object().filter(|m| !m.is_empty()).ok_or("isi harus objek yang nggak kosong")?;
    if jenis == "seri_prosesor" || jenis == "seri_grafis" {
        let isi = seri(g, jenis == "seri_prosesor", sasaran, asal)?;
        return Ok(Usulan { no: 0, jenis: jenis.into(), sasaran: sasaran.into(), isi, sumber: sumber.into(), alasan: rapikan(alasan) });
    }
    let boleh: &[&str] = match jenis {
        "game" => &["ram", "disk", "cpu", "gpu", "saran", "catat", "lewat", "aacStatus"],
        "game_baru" => &["nama", "grup", "ram", "disk", "cpu", "gpu", "saran", "catat", "lewat", "steam", "aac", "aacStatus"],
        "os" => &["ram", "disk"],
        _ => return Err("jenis harus game, game_baru, os, seri_prosesor, atau seri_grafis".into()),
    };
    match jenis {
        "game_baru" => {
            if !(2..=16).contains(&sasaran.len()) || !sasaran.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit()) {
                return Err("id game baru harus 2 sampai 16 huruf kecil atau angka".into());
            }
            if g.ada(false, sasaran)? {
                return Err("id itu sudah dipakai".into());
            }
        }
        _ if !g.ada(jenis == "os", sasaran)? => return Err(format!("{jenis} \"{sasaran}\" nggak ada di database").into()),
        _ => {}
    }

    let mut bersih = json!({});
    for (k, v) in asal {
        if !boleh.contains(&k.as_str()) {
            return Err(format!("kolom \"{k}\" nggak dikenal. Yang boleh: {}", boleh.join(", ")).into());
        }
        bersih[k] = if k == "saran" { syarat(v)? } else { kolom(k, v)? };
    }
    if jenis == "os" && (bersih["ram"].is_null() || bersih["disk"].is_null()) {
        return Err("usulan os butuh ram dan disk".into());
    }
    if jenis == "game_baru" {
        for k in ["nama", "grup", "lewat"] {
            if bersih[k].is_null() {
                return Err(format!("game baru butuh {k}").into());
            }
        }
        // Bentuk akhirnya disamakan dengan game lain
        let mut lengkap = json!({ "id": sasaran, "ram": null, "disk": null, "cpu": "", "gpu": "", "catat": "", "saran": {} });
        if let (Value::Object(l), Value::Object(b)) = (&mut lengkap, bersih) {
            l.extend(b);
        }
        bersih = lengkap;
    }
    Ok(Usulan { no: 0, jenis: jenis.into(), sasaran: sasaran.into(), isi: bersih, sumber: sumber.into(), alasan: rapikan(alasan) })
}

/// Seri prosesor atau kelompok grafis baru. Hasilnya sudah berbentuk sama dengan
/// isi backend/data/prosesor.json dan grafis.json, ditambah "pola" untuk mengenali namanya.
fn seri(g: &Gudang, prosesor: bool, id: &str, asal: &serde_json::Map<String, Value>) -> Result<Value, Galat> {
    let boleh: &[&str] = if prosesor { &["nama", "contoh", "sebutan", "pola", "grafis", "tenaga"] } else { &["nama", "contoh", "sebutan", "pola", "merek", "bawaan", "kelas"] };
    if let Some(k) = asal.keys().find(|k| !boleh.contains(&k.as_str())) {
        return Err(format!("kolom \"{k}\" nggak dikenal. Yang boleh: {}", boleh.join(", ")).into());
    }
    let (keluarga, kunci) = if prosesor { id.split_once(':').ok_or("id seri prosesor ditulis keluarga:seri, misalnya ryzen:11000")? } else { ("", id) };
    if prosesor && (keluarga == "tahu" || !g.ada_keluarga(keluarga)?) {
        return Err(format!("keluarga \"{keluarga}\" nggak ada. Lihat daftarnya lewat lihat_data dengan id prosesor").into());
    }
    let huruf_awal = prosesor || kunci.starts_with(|c: char| c.is_ascii_lowercase());
    if !(1..=12).contains(&kunci.len()) || !huruf_awal || !kunci.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit()) {
        return Err("id seri harus 1 sampai 12 huruf kecil atau angka, dan untuk grafis diawali huruf".into());
    }
    if g.perangkat(prosesor, id)?.is_some() {
        return Err(format!("seri \"{id}\" sudah ada").into());
    }
    let teks = |k: &str, maks: usize| -> Result<String, Galat> {
        let t = rapikan(asal.get(k).and_then(Value::as_str).unwrap_or(""));
        if t.is_empty() || t.chars().count() > maks { Err(format!("kolom {k} harus diisi, paling panjang {maks} huruf").into()) } else { Ok(t) }
    };
    let pilih = |k: &str, sah: &[&str]| -> Result<usize, Galat> {
        let v = asal.get(k).and_then(Value::as_str).unwrap_or("");
        sah.iter().position(|s| *s == v).ok_or_else(|| format!("kolom {k} harus salah satu dari: {}", sah.join(", ")).into())
    };
    let nama = teks("nama", 40)?;
    let pola = teks("pola", 40)?.to_lowercase();
    // Pola yang terlalu umum bisa merebut prosesor lain, jadi wajib menyebut merek dagang dan angka serinya
    let kata = pola.split([' ', '-']).next().unwrap_or("");
    if !pola.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || matches!(b, b' ' | b'-' | b'#'))
        || kata.is_empty() || !kata.starts_with(|c: char| c.is_ascii_lowercase())
        || !pola.bytes().any(|b| b.is_ascii_digit()) || !pola.contains('#')
    {
        return Err("pola ditulis seperti namanya dengan # untuk angka yang bebas, misalnya \"ryzen # 11###\" atau \"rtx 60##\"".into());
    }
    let mut h = json!({ "t": nama, "k": teks("contoh", 60)?, "s": if asal.contains_key("sebutan") { teks("sebutan", 30)? } else { nama.chars().take(30).collect() }, "vk": "ya", "baru": true, "pola": pola });
    if prosesor {
        let gpu = asal.get("grafis").and_then(Value::as_str).unwrap_or("");
        if gpu == "tahu" || !g.perangkat(false, gpu)?.is_some_and(|d| d["pisah"] != true) {
            return Err("kolom grafis harus id grafis bawaan dari lihat_data dengan id grafis, atau \"tanpa\"".into());
        }
        h["v"] = json!(kunci);
        h["gpu"] = json!(gpu);
        h["era"] = json!(4);
        h["avx2"] = json!(true);
        h["tenaga"] = json!(pilih("tenaga", &["lemah", "cukup", "kuat"])?);
    } else {
        let merek = ["nvidia", "amd", "intel"][pilih("merek", &["nvidia", "amd", "intel"])?];
        let bawaan = asal.get("bawaan").and_then(Value::as_bool).unwrap_or(false);
        h["merek"] = json!(merek);
        h["grup"] = json!(match (merek, bawaan) {
            ("amd", true) => "AMD Radeon bawaan",
            ("amd", _) => "AMD Radeon terpisah",
            ("intel", true) => "Intel bawaan",
            ("intel", _) => "Intel Arc terpisah",
            (_, true) => return Err("NVIDIA nggak punya grafis bawaan di daftar ini".into()),
            _ => "NVIDIA GeForce",
        });
        h["kelas"] = json!(pilih("kelas", &["2d", "ringan", "menengah", "modern"])?);
        if !bawaan {
            h["pisah"] = json!(true);
        }
    }
    Ok(h)
}

fn syarat(v: &Value) -> Result<Value, Galat> {
    let mut h = json!({});
    for (k, x) in v.as_object().ok_or("saran harus objek")? {
        if !["ram", "disk", "cpu", "gpu"].contains(&k.as_str()) {
            return Err(format!("kolom saran \"{k}\" nggak dikenal").into());
        }
        h[k] = kolom(k, x)?;
    }
    Ok(h)
}

fn kolom(k: &str, v: &Value) -> Result<Value, Galat> {
    let salah = |s: &str| -> Galat { format!("kolom {k}: {s}").into() };
    match k {
        "ram" | "disk" => {
            let n = v.as_f64().filter(|n| *n >= 0.1 && *n <= if k == "ram" { 256.0 } else { 2000.0 }).ok_or_else(|| salah("harus angka dalam GB yang masuk akal"))?;
            Ok(json!(n))
        }
        "steam" => v.as_u64().filter(|n| *n > 0).map(|n| json!(n)).ok_or_else(|| salah("harus nomor app Steam")),
        _ => {
            let t = rapikan(v.as_str().ok_or_else(|| salah("harus teks"))?);
            let sah = match k {
                "grup" => GRUP.contains(&t.as_str()),
                "lewat" => LEWAT.contains(&t.as_str()),
                "aacStatus" => ["Supported", "Running", "Planned", "Broken", "Denied"].contains(&t.as_str()),
                _ => !t.is_empty(),
            };
            if sah { Ok(json!(t)) } else { Err(salah("nilainya nggak dikenal")) }
        }
    }
}

pub fn terima(g: &Gudang, u: &Usulan) -> Result<(), Galat> {
    match u.jenis.as_str() {
        // Halaman yang sudah kamu setujui jadi rujukan untuk pengecekan berikutnya
        "game" | "game_baru" => {
            let mut isi = u.isi.clone();
            isi["situs"] = json!(u.sumber);
            if u.jenis == "game" { g.terapkan_game(&u.sasaran, &isi)? } else { g.tambah_game(&u.sasaran, &isi)? }
        }
        "seri_prosesor" => g.tambah_prosesor(&u.sasaran, &u.isi)?,
        "seri_grafis" => g.tambah_grafis(&u.sasaran, &u.isi)?,
        _ => {
            // Halaman syarat Ubuntu dicatat per edisi, jadi "ubuntu" berarti edisi utamanya
            let id = if u.sasaran == "ubuntu" { "ubuntu:gnome" } else { &u.sasaran };
            g.terapkan_sumber(id, u.isi["ram"].as_f64().ok_or("ram kosong")?, u.isi["disk"].as_f64().ok_or("disk kosong")?)?;
        }
    }
    g.tandai_usulan(u.no, "diterima")
}

/// `usulan`, `usulan terima <nomor>`, `usulan tolak <nomor>`
pub fn perintah(g: &Gudang, arg: &[String]) -> Result<(), Galat> {
    let antre = g.usulan_menunggu()?;
    let cari = |n: Option<&String>| -> Result<&Usulan, Galat> {
        let no: i64 = n.ok_or("tulis nomor usulannya")?.parse()?;
        antre.iter().find(|u| u.no == no).ok_or_else(|| format!("nggak ada usulan nomor {no} yang menunggu").into())
    };
    match arg.first().map(String::as_str) {
        None if antre.is_empty() => println!("Nggak ada usulan yang menunggu."),
        None => {
            for u in &antre {
                println!("#{} {} {}\n   isi    : {}\n   sumber : {}\n   alasan : {}", u.no, u.jenis, u.sasaran, u.isi, u.sumber, u.alasan);
            }
            println!("\nCek sumbernya dulu, lalu: usulan terima <nomor> atau usulan tolak <nomor>");
        }
        Some("terima") => {
            let u = cari(arg.get(1))?;
            terima(g, u)?;
            println!("Usulan #{} masuk ke data.", u.no);
        }
        Some("tolak") => {
            let u = cari(arg.get(1))?;
            g.tandai_usulan(u.no, "ditolak")?;
            println!("Usulan #{} ditolak.", u.no);
        }
        Some(_) => return Err("pilihannya: terima <nomor> atau tolak <nomor>".into()),
    }
    Ok(())
}

#[cfg(test)]
mod tes {
    use super::*;

    #[test]
    fn usulan_diperiksa_lalu_baru_dipakai_setelah_diterima() {
        let g = Gudang::buka(":memory:").unwrap();
        let s = "https://contoh.id/syarat";
        for (jenis, id, isi, sumber) in [
            ("game", "genshin", json!({ "ram": 9999 }), s),
            ("game", "genshin", json!({ "sql": "x" }), s),
            ("game", "genshin", json!({ "ram": 8 }), "javascript:alert(1)"),
            ("game", "nggakada", json!({ "ram": 8 }), s),
            ("game_baru", "genshin", json!({ "nama": "X", "grup": "Gacha", "lewat": "proton" }), s),
            ("game_baru", "baru", json!({ "nama": "X", "grup": "Lain", "lewat": "proton" }), s),
            ("os", "mx", json!({ "ram": 1 }), s),
        ] {
            assert!(periksa(&g, jenis, id, &isi, sumber, "").is_err(), "{jenis} {id} {isi}");
        }
        let u = periksa(&g, "game", "nikke", &json!({ "disk": 40, "catat": "<img src=x>halo" }), s, "tes").unwrap();
        assert_eq!(u.isi, json!({ "disk": 40.0, "catat": "img src=xhalo" }));
        let nomor = g.simpan_usulan(&u).unwrap();
        let disk = || g.daftar_game().unwrap().into_iter().find(|x| x.id == "nikke").unwrap().data["disk"].clone();
        assert!(disk().is_null());
        perintah(&g, &["terima".into(), nomor.to_string()]).unwrap();
        assert_eq!(disk(), 40.0);
        assert!(perintah(&g, &["terima".into(), nomor.to_string()]).is_err());

        let baru = periksa(&g, "game_baru", "hades", &json!({ "nama": "Hades", "grup": "Santai dan petualangan", "lewat": "proton", "ram": 4 }), s, "").unwrap();
        terima(&g, &baru).unwrap();
        assert!(g.ada(false, "hades").unwrap());
    }

    #[test]
    fn seri_perangkat_baru_ditambah_di_atas_dan_nggak_hilang() {
        let berkas = std::env::temp_dir().join(format!("pasang-os-apa-{}.db", std::process::id()));
        let _ = std::fs::remove_file(&berkas);
        let g = Gudang::buka(berkas.to_str().unwrap()).unwrap();
        let s = "https://contoh.id/spek";
        let seri = |pola: &str, grafis: &str| json!({ "nama": "Seri 11000", "contoh": "11600X", "pola": pola, "grafis": grafis, "tenaga": "kuat" });
        for (id, isi) in [
            ("ryzen", seri("ryzen # 11###", "radeong")),            // tanpa kunci seri
            ("tahu:5", seri("ryzen # 11###", "radeong")),
            ("ryzen:9000", seri("ryzen # 11###", "radeong")),       // sudah ada
            ("ryzen:11000", seri("#####", "radeong")),              // polanya terlalu umum
            ("ryzen:11000", seri("ryzen", "radeong")),
            ("ryzen:11000", seri("ryzen # 1(1|2)", "radeong")),
            ("ryzen:11000", seri("ryzen # 11###", "rtx50")),        // bukan bawaan
            ("ryzen:11000", seri("ryzen # 11###", "nggakada")),
        ] {
            assert!(periksa(&g, "seri_prosesor", id, &isi, s, "").is_err(), "{id} {isi}");
        }
        terima(&g, &periksa(&g, "seri_prosesor", "ryzen:11000", &seri("Ryzen # 11###", "radeong"), s, "").unwrap()).unwrap();
        terima(&g, &periksa(&g, "seri_grafis", "rtx60", &json!({ "nama": "RTX 60", "contoh": "RTX 6060", "pola": "rtx 60##", "merek": "nvidia", "kelas": "modern" }), s, "").unwrap()).unwrap();
        // Program versi baru mengisi ulang daftar bawaan, tapi yang disetujui pemilik tetap ada
        g.lupakan_versi_perangkat();
        drop(g);
        let d = Gudang::buka(berkas.to_str().unwrap()).unwrap().semua().unwrap();
        assert_eq!(d["prosesor"]["ryzen"]["gen"][0]["v"], "11000");
        assert_eq!(d["prosesor"]["ryzen"]["gen"][1]["v"], "ai400");
        let urut: Vec<&String> = d["grafis"].as_object().unwrap().keys().collect();
        let i = urut.iter().position(|k| *k == "rtx60").unwrap();
        assert_eq!((urut[i - 1].as_str(), urut[i + 1].as_str()), ("radeonlama", "rtx50"));
        let _ = std::fs::remove_file(&berkas);
    }
}
