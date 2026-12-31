//! Kebiasaan pakai: daftar di web, dan usulan untuk mengubah atau menambahnya.
//!
//! Delapan kebiasaan dasar punya nilai 0 sampai 10 di tiap OS (kolom guna). Kebiasaan tambahan nggak
//! punya nilai sendiri: hitungannya rata-rata dari kebiasaan dasar di campuran, lalu boleh digeser
//! sedikit per OS. Jadi distro yang ditambahkan belakangan langsung punya nilainya juga.

use serde_json::{json, Map, Value};

use crate::{db::Gudang, distro::GUNA, rapi, usulan::kalimat, Galat};

const GRUP: [&str; 4] = ["Harian", "Hiburan dan kreatif", "Teknis", "Lainnya"];
const GESER: f64 = 2.0;

pub fn bawaan() -> Result<Vec<Value>, Galat> {
    Ok(serde_json::from_str(include_str!("../data/kebiasaan.json"))?)
}

fn kolom(g: &Gudang, k: &str, v: &Value) -> Result<Value, Galat> {
    let salah = |s: String| -> Galat { format!("kolom {k}: {s}").into() };
    match k {
        "nama" | "ket" => {
            let t = kalimat(v.as_str().ok_or_else(|| salah("harus teks".into()))?);
            let (min, maks) = if k == "nama" { (3, 40) } else { (0, 80) };
            if (min..=maks).contains(&t.chars().count()) { Ok(json!(t)) } else { Err(salah(format!("harus {min} sampai {maks} huruf"))) }
        }
        "grup" => v.as_str().filter(|t| GRUP.contains(t)).map(|t| json!(t)).ok_or_else(|| salah(format!("harus salah satu dari {}", GRUP.join(", ")))),
        "tampil" => v.as_bool().map(|b| json!(b)).ok_or_else(|| salah("harus true atau false".into())),
        "campuran" => {
            let d: Vec<String> = match v {
                Value::String(t) => t.split([',', '+']).map(|x| x.trim().to_lowercase()).collect(),
                Value::Array(a) => a.iter().map(|x| x.as_str().unwrap_or("?").trim().to_lowercase()).collect(),
                _ => vec![],
            };
            if !(1..=6).contains(&d.len()) || d.iter().any(|x| !GUNA.contains(&x.as_str())) {
                return Err(salah(format!("harus daftar 1 sampai 6 id kebiasaan dasar: {}. Tulis dua kali kalau bobotnya dobel", GUNA.join(", "))));
            }
            Ok(json!(d))
        }
        "geser" => {
            let m = v.as_object().ok_or_else(|| salah("harus objek, misalnya bazzite: 1".into()))?;
            for (os, n) in m {
                if g.data_os(os)?.is_none() || n.as_f64().is_none_or(|n| n.abs() > GESER) {
                    return Err(salah(format!("isinya id OS yang ada dengan angka -{GESER} sampai {GESER}. Yang salah: {os}")));
                }
            }
            Ok(v.clone())
        }
        _ => Err(format!("kolom \"{k}\" nggak dikenal. Yang boleh: nama, ket, grup, tampil, campuran, geser").into()),
    }
}

pub fn periksa(g: &Gudang, jenis: &str, id: &str, isi: &Map<String, Value>) -> Result<Value, Galat> {
    let mut h = json!({});
    let mut salah = Vec::new();
    for (k, v) in isi {
        match kolom(g, k, v) {
            Ok(v) => h[k] = v,
            Err(e) => salah.push(e.to_string()),
        }
    }
    let ada = g.kebiasaan(id)?;
    if jenis == "kebiasaan_baru" {
        if ada.is_some() || !(2..=16).contains(&id.len()) || !id.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit()) {
            salah.push("id kebiasaan baru harus 2 sampai 16 huruf kecil atau angka, dan belum dipakai".into());
        }
        let kurang: Vec<&str> = ["nama", "campuran"].into_iter().filter(|k| !isi.contains_key(*k)).collect();
        if !kurang.is_empty() {
            salah.push(format!("kebiasaan baru butuh {}", kurang.join(" dan ")));
        }
        if let Some(n) = h["nama"].as_str() {
            if g.semua_kebiasaan()?.iter().any(|k| k["nama"].as_str().is_some_and(|x| x.eq_ignore_ascii_case(n))) {
                salah.push("kebiasaan dengan nama itu sudah ada".into());
            }
        }
        rapi::cek(salah)?;
        if h["grup"].is_null() {
            h["grup"] = json!("Lainnya");
        }
        return Ok(h);
    }
    if ada.is_none() {
        salah.push(format!("kebiasaan \"{id}\" nggak ada. Lihat lihat_data id kebiasaan"));
    } else if GUNA.contains(&id) && ["campuran", "geser"].iter().any(|k| isi.contains_key(*k)) {
        salah.push(format!("{id} itu kebiasaan dasar, jadi nggak punya campuran dan geser. Nilainya per OS diubah lewat jenis os, kolom guna"));
    }
    rapi::cek(salah)?;
    Ok(h)
}

pub fn terapkan(g: &Gudang, id: &str, isi: &Value) -> Result<(), Galat> {
    let mut d = g.kebiasaan(id)?.unwrap_or_else(|| json!({ "id": id, "ket": "" }));
    for (k, v) in isi.as_object().into_iter().flatten() {
        if k == "geser" && d[k].is_object() {
            for (os, n) in v.as_object().into_iter().flatten() {
                d[k][os] = n.clone();
            }
        } else {
            d[k] = v.clone();
        }
    }
    g.simpan_kebiasaan(id, &d)
}

/// Untuk lihat_data id kebiasaan
pub fn lihat(g: &Gudang) -> Result<Value, Galat> {
    Ok(json!({
        "cara": "Delapan kebiasaan dasar bisa diganti nama, ket, grup, dan disembunyikan dengan tampil false. Menambah: jenis kebiasaan_baru, id huruf kecil, isi nama dan campuran. campuran berisi id kebiasaan dasar yang paling menggambarkannya, dan nilainya di tiap OS dihitung dari rata-ratanya. Tulis satu id dua kali kalau bobotnya dobel, misalnya koding, koding, server. ket satu frasa pendek penjelasnya. geser cuma diisi kalau ada OS yang jelas lebih atau kurang cocok dari rata-rata itu, paling jauh 2, dan sebutkan sebabnya di alasan. Kalau pemilik web yang minta, sumber boleh diisi permintaan pemilik web.",
        "dasar": GUNA, "grup": GRUP, "kebiasaan": g.semua_kebiasaan()?
    }))
}

#[cfg(test)]
mod tes {
    use super::*;
    use crate::usulan::{ajukan, periksa as cek_usulan, perintah};

    #[test]
    fn kebiasaan_bisa_diganti_ditambah_dan_dihapus() {
        let g = Gudang::buka(":memory:").unwrap();
        let mut dasar: Vec<String> = bawaan().unwrap().iter().map(|k| k["id"].as_str().unwrap().into()).collect();
        dasar.sort();
        let mut guna = GUNA.to_vec();
        guna.sort();
        assert_eq!(dasar, guna);

        let kirim = |jenis: &str, id: &str, isi: Value| cek_usulan(&g, jenis, id, &isi, "permintaan pemilik web", "tes").and_then(|u| ajukan(&g, u, false));
        let terima = || perintah(&g, &["terima".into(), g.usulan_menunggu().unwrap()[0].no.to_string()]).unwrap();
        for (jenis, id, isi) in [
            ("kebiasaan_baru", "vm", json!({ "nama": "Mesin virtual" })), ("kebiasaan_baru", "vm", json!({ "nama": "Mesin virtual", "campuran": ["koding", "vm"] })),
            ("kebiasaan_baru", "web", json!({ "nama": "Lain", "campuran": ["web"] })), ("kebiasaan_baru", "main", json!({ "nama": "main game", "campuran": ["game"] })),
            ("kebiasaan_baru", "vm", json!({ "nama": "Mesin virtual", "campuran": ["koding"], "geser": { "debian": 5 } })), ("kebiasaan_baru", "vm", json!({ "nama": "Mesin virtual", "campuran": ["koding"], "geser": { "nggakada": 1 } })),
            ("kebiasaan", "vm", json!({ "nama": "Mesin virtual" })), ("kebiasaan", "web", json!({ "campuran": ["game"] })), ("kebiasaan", "web", json!({ "nilai": 9 })), ("kebiasaan", "web", json!({ "nama": "" })),
        ] {
            assert!(kirim(jenis, id, isi.clone()).is_err(), "{jenis} {id} {isi}");
        }
        kirim("kebiasaan_baru", "vm", json!({ "nama": "Mesin <b>virtual", "campuran": "koding, server", "geser": { "debian": 1 } })).unwrap();
        terima();
        // Campuran diganti utuh, sedangkan geser digabung
        kirim("kebiasaan", "vm", json!({ "campuran": ["koding", "koding", "server"], "geser": { "arch": -1 } })).unwrap();
        terima();
        let vm = g.kebiasaan("vm").unwrap().unwrap();
        assert_eq!((&vm["nama"], &vm["grup"], &vm["campuran"], &vm["geser"]), (&json!("Mesin bvirtual"), &json!("Lainnya"), &json!(["koding", "koding", "server"]), &json!({ "debian": 1, "arch": -1 })));
        kirim("kebiasaan", "web", json!({ "nama": "Internetan", "tampil": "false" })).unwrap();
        terima();
        assert!(kirim("kebiasaan", "web", json!({ "nama": "Internetan" })).unwrap().starts_with("Nggak ada"));
        let d = g.semua().unwrap();
        let web = d["kebiasaan"].as_array().unwrap().iter().find(|k| k["id"] == "web").unwrap();
        assert_eq!((&web["nama"], &web["tampil"]), (&json!("Internetan"), &json!(false)));
        assert_eq!(d["kebiasaan"].as_array().unwrap().last().unwrap()["id"], "vm");
        assert!(perintah(&g, &["hapus".into(), "kebiasaan".into(), "web".into()]).is_err());
        perintah(&g, &["hapus".into(), "kebiasaan".into(), "vm".into()]).unwrap();
        assert!(g.kebiasaan("vm").unwrap().is_none());
    }
}
