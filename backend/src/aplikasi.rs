//! Memeriksa usulan soal aplikasi dan jalur penggantinya, serta skor kekuatan perangkat.
//!
//! AI melihat dan mengirim bentuk datar ({ "ram": 4, "kalauBerat": "..." }), sedangkan di database
//! bentuknya sama dengan backend/data/aplikasi.json. Dua fungsi di bawah yang menerjemahkannya.

use serde_json::{json, Map, Value};

use crate::{rapi, db::Gudang, usulan::{alamat_sah, kalimat}, Galat};

const CARA: [&str; 6] = ["asli", "ganti", "web", "proton", "wine", "vm"];
/// Tabel skor yang boleh ditambah kuncinya. Sisanya cuma boleh diganti angkanya, karena kuncinya dipakai kode.
const BISA_TAMBAH: [&str; 10] = ["inti", "nvidia", "nvidialaptop", "mx", "rx", "radeonlama", "arc", "radeonbawaan", "arcbawaan", "intelhd"];

/// Kelompok di laci aplikasi
pub const GRUP: [&str; 6] = ["Kantor", "Desain dan video", "Musik dan suara", "Teknik", "Game", "Lainnya"];

/// (nama untuk AI, nama di database, jenis nilainya)
const KOLOM_APLIKASI: &[(&str, &str, char)] = &[("ram", "ram", 'g'), ("era", "era", 'e'), ("teks", "teks", 't'), ("kalauBerat", "saran", 't'), ("tanpa32bit", "no32", 'b'), ("butuhAvx2", "avx2", 'b')];
const KOLOM_JALUR: &[(&str, &str, char)] = &[
    ("nama", "nama", 't'), ("cara", "cara", 'c'), ("ram", "ram", 'g'), ("disk", "disk", 'g'), ("poin", "poin", 'p'), ("level", "level", 'l'), ("era", "era", 'e'),
    ("situs", "situs", 'u'), ("teks", "teks", 't'), ("gagal", "gagal", 't'), ("flex", "flex", 't'), ("bisa32bit", "bit32", 'b'), ("butuhGpu", "gpu", 'b'),
    ("versiAsli", "asli", 'b'), ("cumaInfo", "info", 'b'), ("vulkanKurang", "vulkanKurang", 'b'),
];

fn nilai(k: &str, jenis: char, v: &Value) -> Result<Value, Galat> {
    let salah = |s: &str| -> Galat { format!("kolom {k}: {s}").into() };
    let bulat = |a: i64, b: i64| v.as_i64().filter(|n| (a..=b).contains(n)).map(|n| json!(n)).ok_or_else(|| salah(&format!("harus angka bulat {a} sampai {b}")));
    match jenis {
        'g' => bulat(1, 4000),
        'e' => bulat(1, 4),
        'l' => bulat(1, 3),
        'p' => bulat(-40, 0),
        'b' => v.as_bool().map(|b| json!(b)).ok_or_else(|| salah("harus true atau false")),
        'u' => v.as_str().filter(|u| alamat_sah(u)).map(|u| json!(u)).ok_or_else(|| salah("harus alamat https")),
        'c' => v.as_str().filter(|c| CARA.contains(c)).map(|c| json!(c)).ok_or_else(|| salah(&format!("harus salah satu dari {}", CARA.join(", ")))),
        _ => Ok(json!(kalimat(v.as_str().ok_or_else(|| salah("harus teks"))?))),
    }
}

fn saring(kolom: &[(&str, &str, char)], tambahan: &[&str], isi: &Map<String, Value>) -> Result<Value, Galat> {
    let mut h = json!({});
    let mut salah = Vec::new();
    for (k, v) in isi {
        match kolom.iter().find(|(a, _, _)| a == k) {
            Some((_, _, jenis)) => match nilai(k, *jenis, v) {
                Ok(v) => h[k] = v,
                Err(e) => salah.push(e.to_string()),
            },
            None if tambahan.contains(&k.as_str()) => h[k] = v.clone(),
            None => salah.push(format!("kolom \"{k}\" nggak dikenal. Yang boleh: {}", kolom.iter().map(|x| x.0).chain(tambahan.iter().copied()).collect::<Vec<_>>().join(", "))),
        }
    }
    rapi::cek(salah)?;
    Ok(h)
}

fn id_sah(id: &str) -> bool {
    (2..=16).contains(&id.len()) && id.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit())
}

fn nama_sah(isi: &Value, k: &str) -> Result<(), Galat> {
    if isi[k] == "" { Err(format!("{k} nggak boleh kosong").into()) } else { Ok(()) }
}

fn grup_sah(isi: &Value) -> Result<(), Galat> {
    if isi["grup"].is_null() || GRUP.iter().any(|g| isi["grup"] == *g) { Ok(()) } else { Err(format!("grup aplikasi harus salah satu dari {}", GRUP.join(", ")).into()) }
}

/// Jalur baru harus lengkap: tanpa ini hitungan di web nggak jalan.
fn jalur_lengkap(isi: &Value) -> Result<(), Galat> {
    let mut kurang: Vec<&str> = ["nama", "cara"].into_iter().filter(|k| isi[k].as_str().is_none_or(str::is_empty)).collect();
    if isi["gagal"].as_str().is_none_or(str::is_empty) {
        kurang.extend(["ram", "poin", "teks", "situs"].into_iter().filter(|k| isi[k].is_null()));
    }
    if kurang.is_empty() { Ok(()) } else { Err(format!("jalur baru butuh {}. ram, poin, teks, dan situs boleh kosong cuma kalau kolom gagal diisi alasannya", kurang.join(", ")).into()) }
}

pub fn periksa(g: &Gudang, jenis: &str, id: &str, isi: &Map<String, Value>) -> Result<Value, Galat> {
    if jenis == "skor" {
        let (tabel, kunci) = id.split_once(':').ok_or("id skor ditulis tabel:kunci, misalnya nvidia:5090. Daftarnya ada di lihat_data id skor")?;
        if let Some(k) = isi.keys().find(|k| *k != "nilai") {
            return Err(format!("kolom \"{k}\" nggak dikenal. Skor cuma punya kolom nilai").into());
        }
        let n = isi.get("nilai").and_then(Value::as_f64).filter(|n| (0.1..=2000.0).contains(n)).ok_or("nilai harus angka 0,1 sampai 2000")?;
        if g.skor(tabel, kunci)?.is_none() {
            let boleh = BISA_TAMBAH.contains(&tabel) || tabel == "kelompok" && g.ada_grafis(kunci)?;
            let huruf = (1..=20).contains(&kunci.len()) && kunci.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b' ' || b == b':');
            if !boleh || !huruf {
                return Err(format!("{id} nggak ada, dan tabel itu nggak bisa ditambah. Lihat lihat_data id skor").into());
            }
        }
        return Ok(json!({ "nilai": n }));
    }
    if jenis == "aplikasi" {
        if g.aplikasi(id)?.is_none() {
            return Err(format!("aplikasi \"{id}\" nggak ada. Lihat lihat_data id aplikasi").into());
        }
        let mut h = saring(KOLOM_APLIKASI, &["nama", "pilihan", "grup"], isi)?;
        grup_sah(&h)?;
        for k in ["nama", "pilihan"] {
            if !h[k].is_null() {
                h[k] = nilai(k, 't', &h[k])?;
                nama_sah(&h, k)?;
            }
        }
        return Ok(h);
    }
    if jenis == "aplikasi_baru" {
        if !id_sah(id) || g.aplikasi(id)?.is_some() {
            return Err("id aplikasi baru harus 2 sampai 16 huruf kecil atau angka, dan belum dipakai".into());
        }
        let mut h = saring(KOLOM_APLIKASI, &["nama", "pilihan", "grup", "jalur"], isi)?;
        let kurang: Vec<&str> = ["nama", "ram", "era", "teks", "jalur"].into_iter().filter(|k| h[k].is_null()).collect();
        if !kurang.is_empty() {
            return Err(format!("aplikasi baru butuh {}", kurang.join(", ")).into());
        }
        h["nama"] = nilai("nama", 't', &h["nama"])?;
        nama_sah(&h, "nama")?;
        if h["grup"].is_null() {
            h["grup"] = json!("Lainnya");
        }
        grup_sah(&h)?;
        h["pilihan"] = if h["pilihan"].is_null() { h["nama"].clone() } else { nilai("pilihan", 't', &h["pilihan"])? };
        let asal = h["jalur"].as_array().filter(|j| (1..=8).contains(&j.len())).ok_or("jalur harus daftar berisi 1 sampai 8 jalan keluar di Linux")?.clone();
        let mut bersih: Vec<Value> = Vec::new();
        let mut salah = Vec::new();
        for j in &asal {
            let kid = j["id"].as_str().filter(|i| id_sah(i) && !bersih.iter().any(|b| b["id"] == *i)).ok_or("tiap jalur butuh id sendiri, 2 sampai 16 huruf kecil atau angka")?;
            let mut m = j.as_object().ok_or("isi jalur harus objek")?.clone();
            m.remove("id");
            match saring(KOLOM_JALUR, &[], &m).and_then(|b| jalur_lengkap(&b).map(|()| b)) {
                Ok(mut b) => {
                    b["id"] = json!(kid);
                    bersih.push(b);
                }
                Err(e) => salah.push(format!("jalur {kid}: {}", e.to_string().lines().filter(|b| !b.starts_with("Ada ")).map(|b| b.trim_start_matches("- ")).collect::<Vec<_>>().join("; "))),
            }
        }
        rapi::cek(salah)?;
        h["jalur"] = json!(bersih);
        return Ok(h);
    }
    // jenis "jalur"
    let (app, jalur) = id.split_once(':').ok_or("id jalur ditulis aplikasi:jalur, misalnya office:onlyoffice")?;
    let data = g.aplikasi(app)?.ok_or_else(|| format!("aplikasi \"{app}\" nggak ada"))?;
    let daftar = data["jalur"].as_array().ok_or("data aplikasinya rusak")?;
    let ada = daftar.iter().any(|j| j["id"] == jalur);
    let h = saring(KOLOM_JALUR, &["hapus"], isi)?;
    if !h["hapus"].is_null() {
        if h != json!({ "hapus": true }) {
            return Err("hapus cuma boleh sendirian dan isinya true".into());
        }
        if !ada || daftar.len() < 2 {
            return Err("jalur itu nggak ada, atau tinggal satu-satunya".into());
        }
        return Ok(h);
    }
    if !h["nama"].is_null() {
        nama_sah(&h, "nama")?;
    }
    if !ada {
        if !id_sah(jalur) || daftar.len() >= 12 {
            return Err("id jalur baru harus 2 sampai 16 huruf kecil atau angka, dan satu aplikasi paling banyak punya 12 jalur".into());
        }
    }
    // Yang dilihat hasil akhirnya, supaya jalur lama juga nggak jadi setengah jadi
    let mut akhir = sekarang(g, jenis, id)?;
    if akhir.is_null() {
        akhir = json!({});
    }
    for (k, v) in h.as_object().into_iter().flatten() {
        akhir[k] = v.clone();
    }
    jalur_lengkap(&akhir)?;
    Ok(h)
}

/// Dari bentuk database ke bentuk datar
fn datar(kolom: &[(&str, &str, char)], asal: &Value) -> Value {
    let mut h = json!({});
    for (a, b, _) in kolom {
        if !asal[*b].is_null() {
            h[*a] = asal[*b].clone();
        }
    }
    h
}

/// Dari bentuk datar ke bentuk database. Teks kosong berarti kolomnya dihapus.
fn tempel(kolom: &[(&str, &str, char)], tujuan: &mut Value, isi: &Value) {
    let Some(t) = tujuan.as_object_mut() else { return };
    for (a, b, _) in kolom {
        match &isi[*a] {
            Value::Null => {}
            v if *v == "" => drop(t.shift_remove(*b)),
            v => drop(t.insert(b.to_string(), v.clone())),
        }
    }
}

fn aplikasi_datar(d: &Value) -> Value {
    let mut h = datar(KOLOM_APLIKASI, &d["asli"]);
    h["nama"] = d["nama"].clone();
    h["pilihan"] = d["pilihan"].clone();
    h["grup"] = d["grup"].clone();
    h
}

/// Isi yang dipakai sekarang, dalam bentuk yang sama dengan usulannya. null kalau belum ada.
pub fn sekarang(g: &Gudang, jenis: &str, id: &str) -> Result<Value, Galat> {
    let (depan, belakang) = id.split_once(':').unwrap_or((id, ""));
    Ok(match jenis {
        "skor" => g.skor(depan, belakang)?.map_or(Value::Null, |n| json!({ "nilai": n })),
        "aplikasi" => g.aplikasi(id)?.map_or(Value::Null, |d| aplikasi_datar(&d)),
        "jalur" => g.aplikasi(depan)?.and_then(|d| d["jalur"].as_array()?.iter().find(|j| j["id"] == belakang).map(|j| datar(KOLOM_JALUR, j))).unwrap_or_default(),
        _ => Value::Null,
    })
}

pub fn terapkan(g: &Gudang, jenis: &str, id: &str, isi: &Value) -> Result<(), Galat> {
    let (depan, belakang) = id.split_once(':').unwrap_or((id, ""));
    match jenis {
        "skor" => return g.simpan_skor(depan, belakang, isi["nilai"].as_f64().ok_or("nilai kosong")?),
        "aplikasi" => {
            let mut d = g.aplikasi(id)?.ok_or("aplikasinya sudah nggak ada")?;
            tempel(KOLOM_APLIKASI, &mut d["asli"], isi);
            for k in ["nama", "pilihan", "grup"] {
                if !isi[k].is_null() {
                    d[k] = isi[k].clone();
                }
            }
            g.simpan_aplikasi(id, &d)
        }
        "aplikasi_baru" => {
            let mut asli = json!({});
            tempel(KOLOM_APLIKASI, &mut asli, isi);
            let jalur: Vec<Value> = isi["jalur"].as_array().into_iter().flatten().map(|j| {
                let mut b = json!({ "id": j["id"] });
                tempel(KOLOM_JALUR, &mut b, j);
                b
            }).collect();
            g.simpan_aplikasi(id, &json!({ "id": id, "nama": isi["nama"], "pilihan": isi["pilihan"], "grup": isi["grup"], "asli": asli, "jalur": jalur }))
        }
        _ => {
            let mut d = g.aplikasi(depan)?.ok_or("aplikasinya sudah nggak ada")?;
            let daftar = d["jalur"].as_array_mut().ok_or("data aplikasinya rusak")?;
            let letak = daftar.iter().position(|j| j["id"] == belakang);
            match letak {
                Some(i) if isi["hapus"] == true => {
                    if daftar.len() < 2 {
                        return Err("tinggal satu jalur, jadi nggak bisa dihapus".into());
                    }
                    daftar.remove(i);
                }
                Some(i) => tempel(KOLOM_JALUR, &mut daftar[i], isi),
                None if isi["hapus"] == true => return Err("jalurnya sudah nggak ada".into()),
                None => {
                    let mut b = json!({ "id": belakang });
                    tempel(KOLOM_JALUR, &mut b, isi);
                    daftar.push(b);
                }
            }
            g.simpan_aplikasi(depan, &d)
        }
    }
}

/// Untuk lihat_data. None kalau id-nya bukan soal skor atau aplikasi.
pub fn lihat(g: &Gudang, id: &str) -> Result<Option<Value>, Galat> {
    if id == "skor" {
        return Ok(Some(json!({
            "cara": "Kekuatan relatif: grafis GTX 1060 6 GB = 100, satu inti prosesor Core i5-8400 = 100. Ambil skor 3DMark Fire Strike Graphics dari technical.city atau notebookcheck.net, bagi 130, lalu bulatkan. Untuk grafis Intel kalikan 0,9 dulu. Id usulannya tabel:kunci, misalnya nvidia:5090. nvidialaptop untuk versi laptop, radeonbawaan dan arcbawaan untuk grafis bawaan, kelompok untuk yang tipenya nggak diketahui (nilai terlemah), kelompokatas nilai terkuatnya.",
            "bisa_ditambah": BISA_TAMBAH, "skor": g.semua_skor()?
        })));
    }
    if id == "aplikasi" {
        let d: Vec<Value> = g.semua_aplikasi()?.iter().map(|a| json!({ "id": format!("aplikasi:{}", a["id"].as_str().unwrap_or("")), "nama": a["nama"],
            "jalur": a["jalur"].as_array().into_iter().flatten().map(|j| format!("{}:{} = {}", a["id"].as_str().unwrap_or(""), j["id"].as_str().unwrap_or(""), j["nama"].as_str().unwrap_or(""))).collect::<Vec<_>>() })).collect();
        return Ok(Some(json!(d)));
    }
    let Some(app) = id.strip_prefix("aplikasi:") else { return Ok(None) };
    let d = g.aplikasi(app)?.ok_or_else(|| format!("aplikasi \"{app}\" nggak ada"))?;
    let mut h = aplikasi_datar(&d);
    h["jalur"] = d["jalur"].as_array().into_iter().flatten().map(|j| { let mut b = datar(KOLOM_JALUR, j); b["id"] = json!(format!("{app}:{}", j["id"].as_str().unwrap_or(""))); b }).collect();
    Ok(Some(h))
}

#[cfg(test)]
mod tes {
    use super::*;
    use crate::usulan::{ajukan, periksa as cek_usulan, perintah};

    #[test]
    fn skor_dan_jalur_bisa_diganti_lewat_usulan() {
        let g = Gudang::buka(":memory:").unwrap();
        let s = "https://technical.city/en/gpu/contoh";
        let kirim = |jenis: &str, id: &str, isi: Value, paksa: bool| cek_usulan(&g, jenis, id, &isi, s, "tes").and_then(|u| ajukan(&g, u, paksa));
        let terima = || perintah(&g, &["terima".into(), g.usulan_menunggu().unwrap()[0].no.to_string()]).unwrap();

        // Skor
        assert!(kirim("skor", "radeonbawaan:780", json!({ "nilai": 64 }), false).unwrap().starts_with("Nggak ada"));
        assert!(kirim("skor", "radeonbawaan:780", json!({ "nilai": 7985 }), true).is_err());
        assert!(kirim("skor", "radeonbawaan:780", json!({ "nilai": 200 }), false).is_err());   // beda lebih dari dua kali
        for (id, isi) in [("umum:baru", json!({ "nilai": 5 })), ("nvidia", json!({ "nilai": 5 })), ("nvidia:<b>", json!({ "nilai": 5 })), ("nvidia:6090", json!({ "ram": 5 }))] {
            assert!(kirim("skor", id, isi, false).is_err(), "{id}");
        }
        kirim("skor", "radeonbawaan:780", json!({ "nilai": 66 }), false).unwrap();
        terima();
        kirim("skor", "nvidia:6090", json!({ "nilai": 700 }), false).unwrap();
        terima();
        let d = g.semua().unwrap();
        assert_eq!((&d["skor"]["radeonbawaan"]["780"], &d["skor"]["nvidia"]["6090"]), (&json!(66), &json!(700)));

        // Jalur: ganti, hapus kolom, tambah, hapus
        for (id, isi) in [("office:baru", json!({ "nama": "X", "cara": "ganti" })), ("office", json!({ "ram": 1 })), ("office:web", json!({ "situs": "javascript:1" })), ("office:web", json!({ "poin": 5 })),
                          ("office:web", json!({ "nama": "" })), ("office:office2016", json!({ "gagal": "" })), ("office:web", json!({ "hapus": true, "ram": 2 }))] {
            assert!(kirim("jalur", id, isi.clone(), false).is_err(), "{id} {isi}");
        }
        kirim("jalur", "office:onlyoffice", json!({ "ram": 2, "teks": "Mirip <b>Office</b>." }), false).unwrap();
        terima();
        kirim("jalur", "office:baru", json!({ "nama": "WPS Office", "cara": "ganti", "ram": 2, "poin": -4, "teks": "Tampilannya mirip.", "situs": "https://www.wps.com/" }), false).unwrap();
        terima();
        kirim("jalur", "office:office2007", json!({ "hapus": true }), false).unwrap();
        terima();
        let a = g.aplikasi("office").unwrap().unwrap();
        let cari = |id: &str| a["jalur"].as_array().unwrap().iter().find(|j| j["id"] == id).cloned();
        assert_eq!(cari("onlyoffice").unwrap()["teks"], "Mirip bOffice/b.");
        assert_eq!(cari("baru").unwrap()["poin"], -4);
        assert!(cari("office2007").is_none());

        // Aplikasi
        kirim("aplikasi", "office", json!({ "ram": 8, "kalauBerat": "" }), false).unwrap();
        terima();
        let a = g.aplikasi("office").unwrap().unwrap();
        assert_eq!((&a["asli"]["ram"], a["asli"].get("saran")), (&json!(8), None));
        assert!(kirim("aplikasi_baru", "musik", json!({ "nama": "FL Studio", "ram": 4, "era": 2, "teks": "x", "jalur": [] }), false).is_err());
        kirim("aplikasi_baru", "musik", json!({ "nama": "FL Studio", "ram": 4, "era": 2, "teks": "Minta RAM 4 GB.", "jalur": [{ "id": "lmms", "nama": "LMMS", "cara": "ganti", "ram": 2, "poin": -10, "teks": "Gratis.", "situs": "https://lmms.io/" }] }), false).unwrap();
        terima();
        let m = g.aplikasi("musik").unwrap().unwrap();
        assert_eq!((&m["pilihan"], &m["jalur"][0]["id"], &m["asli"]["era"], &m["grup"]), (&json!("FL Studio"), &json!("lmms"), &json!(2), &json!("Lainnya")));
        assert!(kirim("aplikasi", "musik", json!({ "grup": "Gacha" }), false).is_err());
        kirim("aplikasi", "musik", json!({ "grup": "Musik dan suara" }), false).unwrap();
        terima();
        assert_eq!(g.aplikasi("musik").unwrap().unwrap()["grup"], "Musik dan suara");
        assert!(kirim("jalur", "musik:lmms", json!({ "hapus": true }), false).is_err());

        // Data bawaan versi baru nggak menimpa yang sudah diganti
        g.simpan_meta("versi_skor", "0").unwrap();
        g.isi_skor().unwrap();
        assert_eq!(g.skor("radeonbawaan", "780").unwrap(), Some(66.0));
        assert_eq!(g.aplikasi("office").unwrap().unwrap()["asli"]["ram"], 8);
        assert_eq!(g.semua_aplikasi().unwrap().len(), 7);
    }
}
