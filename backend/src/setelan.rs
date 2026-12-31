//! Angka dan keterangan umum yang dipakai web, di luar data OS, game, dan aplikasi.
//! Kuncinya tetap, karena dibaca kode. Yang bisa diganti cuma isinya.

use serde_json::{json, Map, Value};

use crate::{db::Gudang, rapi, usulan::{alamat_sah, kalimat}, Galat};

pub fn bawaan() -> Result<Map<String, Value>, Galat> {
    Ok(serde_json::from_str(include_str!("../data/setelan.json"))?)
}

fn batas(id: &str, k: &str) -> (f64, f64) {
    match (id, k) {
        (_, "poin") => (-40.0, 0.0),
        ("saranram", _) => (1.0, 64.0),
        ("ramdesktop", _) => (0.25, 16.0),
        _ => (1.0, 4096.0),
    }
}

pub fn periksa(g: &Gudang, id: &str, isi: &Map<String, Value>) -> Result<Value, Galat> {
    let kini = g.setelan(id)?.ok_or_else(|| format!("setelan \"{id}\" nggak ada. Lihat lihat_data id setelan"))?;
    let mut h = json!({});
    let mut salah = Vec::new();
    for (k, v) in isi {
        match &kini[k] {
            Value::Number(_) => {
                let (a, b) = batas(id, k);
                match v.as_f64().filter(|n| (a..=b).contains(n)) {
                    Some(_) => h[k] = v.clone(),
                    None => salah.push(format!("kolom {k}: harus angka {a} sampai {b}")),
                }
            }
            Value::String(_) => match v.as_str() {
                Some(t) if k == "situs" && !t.is_empty() && !alamat_sah(t) => salah.push("kolom situs: harus alamat https atau kosong".into()),
                Some("") if k == "singkat" || k == "nama" => salah.push(format!("kolom {k}: nggak boleh kosong")),
                Some(t) => h[k] = json!(kalimat(t)),
                None => salah.push(format!("kolom {k}: harus teks")),
            },
            _ => salah.push(format!("kolom \"{k}\" nggak ada di {id}. Yang ada: {}", kini.as_object().map(|o| o.keys().cloned().collect::<Vec<_>>().join(", ")).unwrap_or_default())),
        }
    }
    rapi::cek(salah)?;
    Ok(h)
}

pub fn terapkan(g: &Gudang, id: &str, isi: &Value) -> Result<(), Galat> {
    let mut d = g.setelan(id)?.ok_or("setelannya sudah nggak ada")?;
    for (k, v) in isi.as_object().into_iter().flatten() {
        d[k] = v.clone();
    }
    g.simpan_setelan(id, &d)
}

/// Untuk lihat_data id setelan
pub fn lihat(g: &Gudang) -> Result<Value, Galat> {
    let kini = g.semua_setelan()?;
    let d: Map<String, Value> = bawaan()?.into_iter().map(|(id, x)| { let n = kini[&id].clone(); (id, json!({ "ket": x["ket"], "nilai": n })) }).collect();
    Ok(json!({ "cara": "Ganti dengan jenis setelan, id-nya kunci di bawah, dan isi cuma kolom yang berubah. Nggak bisa menambah kunci baru. Ubah cuma kalau pemilik web yang minta.", "setelan": d }))
}

#[cfg(test)]
mod tes {
    use super::*;
    use crate::usulan::{ajukan, periksa as cek_usulan, perintah};

    #[test]
    fn setelan_dan_catatan_khas_bisa_diganti() {
        let g = Gudang::buka(":memory:").unwrap();
        let kirim = |jenis: &str, id: &str, isi: Value| cek_usulan(&g, jenis, id, &isi, "https://a.id/", "tes").and_then(|u| ajukan(&g, u, false));
        let terima = || perintah(&g, &["terima".into(), g.usulan_menunggu().unwrap()[0].no.to_string()]).unwrap();
        for (id, isi) in [("saranram", json!({ "biasa": 900 })), ("saranram", json!({ "lain": 8 })), ("nggakada", json!({ "biasa": 8 })), ("lewat:sober", json!({ "situs": "javascript:1" })), ("lewat:sober", json!({ "poin": 5 })), ("lewat:sober", json!({ "nama": "" }))] {
            assert!(kirim("setelan", id, isi.clone()).is_err(), "{id} {isi}");
        }
        kirim("setelan", "saranram", json!({ "biasa": "16 GB" })).unwrap();
        terima();
        kirim("setelan", "lewat:sober", json!({ "teks": "Pasang dari <b>Flathub.", "situs": "" })).unwrap();
        terima();
        let d = g.semua().unwrap();
        assert_eq!((&d["setelan"]["saranram"], &d["setelan"]["lewat:sober"]["teks"], &d["setelan"]["lewat:sober"]["situs"]), (&json!({ "biasa": 16, "server": 4 }), &json!("Pasang dari bFlathub."), &json!("")));
        assert!(kirim("setelan", "saranram", json!({ "biasa": 16 })).unwrap().starts_with("Nggak ada"));

        // Catatan khas OS
        assert_eq!(g.data_os("bazzite").unwrap().unwrap()["khas"].as_array().unwrap().len(), 2);
        assert!(kirim("os", "mint", json!({ "khas": [{ "jika": "hujan", "teks": "a b" }] })).is_err() && kirim("os", "mint", json!({ "khas": [{ "jika": "avx2" }] })).is_err());
        kirim("os", "mint", json!({ "khas": [{ "jika": "driverlama", "teks": "Driver lamanya ada di Driver Manager.", "poin": "-2" }], "kini": "Upgrade lewat Update Manager." })).unwrap();
        terima();
        let mint = g.data_os("mint").unwrap().unwrap();
        assert_eq!((&mint["khas"][0]["poin"], &mint["kini"]), (&json!(-2), &json!("Upgrade lewat Update Manager.")));
        kirim("os", "mint", json!({ "khas": [] })).unwrap();
        terima();
        assert_eq!(g.data_os("mint").unwrap().unwrap()["khas"], json!([]));
    }
}
