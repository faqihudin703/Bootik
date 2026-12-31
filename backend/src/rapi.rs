//! Merapikan isi usulan sebelum diperiksa, dan menyatukan pesan salahnya.
//!
//! Model kecil sering menulis angka sebagai teks. Yang jelas maksudnya dirapikan di sini, bukan ditolak.
//! Agen juga dihentikan setelah beberapa kali gagal, jadi semua kesalahan disebut dalam satu balasan.

use serde_json::{json, Map, Value};

use crate::Galat;

const ANGKA: [&str; 20] = ["ram", "disk", "level", "era", "nvidia", "poin", "nilai", "steam", "tenagaCpu", "biasa", "server", "ddr1", "ddr2", "ddr3", "ddr4", "ddr5", "sangatringan", "ringan", "sedang", "berat"];
const YA_TIDAK: [&str; 18] = ["coret", "tampil", "ssd", "live", "rolling", "bisa32bit", "perkiraan", "kernelLama", "tanpa32bit", "butuhAvx2", "butuhGpu", "versiAsli", "cumaInfo", "vulkanKurang", "hapus", "bawaan", "aac", "paksa"];

/// "2", "20 GB", atau "512 MB". Kalimat seperti "2 GB atau lebih" dibiarkan, biar ditolak pemeriksanya.
fn angka(t: &str) -> Option<Value> {
    let t = t.trim().to_lowercase();
    let (t, kali) = if let Some(x) = t.strip_suffix("mb") { (x, 1.0 / 1024.0) } else { (t.strip_suffix("gb").unwrap_or(&t), 1.0) };
    let n = t.trim().replace(',', ".").parse::<f64>().ok().filter(|n| n.is_finite())? * kali;
    Some(if n.fract() == 0.0 && n.abs() < 1e9 { json!(n as i64) } else { json!(n) })
}

fn satu(k: &str, v: &Value) -> Value {
    match v {
        Value::Object(m) => Value::Object(objek(m)),
        Value::Array(a) if k == "jalur" || k == "khas" => a.iter().map(|x| satu("", x)).collect(),
        Value::String(t) if ANGKA.contains(&k) => angka(t).unwrap_or_else(|| v.clone()),
        Value::String(t) if YA_TIDAK.contains(&k) => match t.trim().to_lowercase().as_str() {
            "true" | "ya" => json!(true),
            "false" | "tidak" => json!(false),
            _ => v.clone(),
        },
        // 2.0 ditulis sebagai 2, supaya kolom angka bulat menerimanya
        Value::Number(n) if ANGKA.contains(&k) => n.as_f64().filter(|n| n.fract() == 0.0 && n.abs() < 1e9).map_or_else(|| v.clone(), |n| json!(n as i64)),
        _ => v.clone(),
    }
}

/// Kolom yang isinya null sama saja dengan nggak ditulis
fn objek(m: &Map<String, Value>) -> Map<String, Value> {
    m.iter().filter(|(_, v)| !v.is_null()).map(|(k, v)| (k.clone(), satu(k, v))).collect()
}

/// Isi usulan sebagai objek. Ada model yang mengirimnya sebagai teks JSON.
pub fn isi(v: &Value) -> Option<Map<String, Value>> {
    let dari_teks = v.as_str().and_then(|t| serde_json::from_str::<Value>(t).ok());
    dari_teks.as_ref().unwrap_or(v).as_object().map(objek).filter(|m| !m.is_empty())
}

/// Semua kesalahan dalam satu pesan
pub fn cek(salah: Vec<String>) -> Result<(), Galat> {
    match salah.len() {
        0 => Ok(()),
        1 => Err(salah[0].clone().into()),
        n => Err(format!("Ada {n} yang perlu diperbaiki. Betulkan semuanya, lalu kirim sekali lagi:\n- {}", salah.join("\n- ")).into()),
    }
}

#[cfg(test)]
mod tes {
    use super::*;

    #[test]
    fn angka_dan_ya_tidak_dirapikan() {
        let r = isi(&json!({ "ram": "2", "disk": "20 GB", "level": 3.0, "rolling": "true", "habis": null, "saran": { "ram": "512 MB", "cpu": "2 GHz" }, "nama": "2" })).unwrap();
        assert_eq!(Value::Object(r), json!({ "ram": 2, "disk": 20, "level": 3, "rolling": true, "saran": { "ram": 0.5, "cpu": "2 GHz" }, "nama": "2" }));
        assert_eq!(isi(&json!("{\"ram\": 4}")).unwrap()["ram"], 4);
        assert_eq!(isi(&json!({ "ram": "2 GB atau lebih" })).unwrap()["ram"], "2 GB atau lebih");
        assert!(isi(&json!({ "ram": null })).is_none() && isi(&json!("halo")).is_none());
    }
}
