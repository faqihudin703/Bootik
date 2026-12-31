//! Usulan perubahan data. Siapa pun yang mengusulkan (orang atau AI lewat MCP),
//! isinya diperiksa di sini dan baru masuk ke data setelah `usulan terima <nomor>`.

use serde_json::{json, Value};

use crate::{aplikasi, cek::rapikan, db::{Gudang, Usulan}, distro, kebiasaan, rapi, setelan, Galat};

const GRUP: [&str; 4] = ["Gacha", "Kompetitif", "Olahraga dan simulasi", "Santai dan petualangan"];
/// Diperiksa di aplikasi.rs
const LAIN: [&str; 4] = ["skor", "aplikasi", "aplikasi_baru", "jalur"];
const LEWAT: [&str; 6] = ["native", "proton", "dwproton", "sober", "fortnite", "blokir"];

/// Periksa usulan mentah. Kolom yang nggak dikenal ditolak, bukan diabaikan,
/// supaya pengusulnya tahu ada yang salah.
pub fn periksa(g: &Gudang, jenis: &str, sasaran: &str, isi: &Value, sumber: &str, alasan: &str) -> Result<Usulan, Galat> {
    // Daftar kebiasaan keputusan pemilik web, jadi nggak selalu ada halaman rujukannya
    let kebiasaan = jenis.starts_with("kebiasaan") || jenis == "setelan";
    let sumber = &if kebiasaan && !alamat_sah(sumber) { "permintaan pemilik web".to_string() } else { sumber.to_string() };
    if !kebiasaan && !alamat_sah(sumber) {
        return Err("sumber harus alamat https halaman tempat datanya diambil".into());
    }
    if jenis.starts_with("game") && situs_perangkat(sumber) {
        return Err("sumber harus halaman syarat gamenya, bukan situs Intel, AMD, atau NVIDIA".into());
    }
    let asal = &rapi::isi(isi).ok_or("isi harus objek yang nggak kosong")?;
    let id = if jenis == "os_baru" { distro::rapikan_id(sasaran) } else { sasaran.to_string() };
    let sasaran = id.as_str();
    if jenis == "seri_prosesor" || jenis == "seri_grafis" {
        let isi = seri(g, jenis == "seri_prosesor", sasaran, asal)?;
        return Ok(Usulan { no: 0, jenis: jenis.into(), sasaran: sasaran.into(), isi, sumber: sumber.into(), alasan: rapikan(alasan) });
    }
    if kebiasaan {
        let isi = if jenis == "setelan" { setelan::periksa(g, sasaran, asal)? } else { kebiasaan::periksa(g, jenis, sasaran, asal)? };
        return Ok(Usulan { no: 0, jenis: jenis.into(), sasaran: sasaran.into(), isi, sumber: sumber.into(), alasan: rapikan(alasan) });
    }
    if LAIN.contains(&jenis) {
        let isi = aplikasi::periksa(g, jenis, sasaran, asal)?;
        return Ok(Usulan { no: 0, jenis: jenis.into(), sasaran: sasaran.into(), isi, sumber: sumber.into(), alasan: rapikan(alasan) });
    }
    if jenis == "os" || jenis == "os_baru" {
        let isi = distro::periksa(g, jenis, sasaran, asal)?;
        return Ok(Usulan { no: 0, jenis: jenis.into(), sasaran: sasaran.into(), isi, sumber: sumber.into(), alasan: rapikan(alasan) });
    }
    let boleh: &[&str] = match jenis {
        "game" => &["nama", "grup", "situs", "steam", "ram", "disk", "cpu", "gpu", "saran", "ssd", "catatSyarat", "catat", "catatWin", "lewat", "aac", "aacStatus"],
        "game_baru" => &["nama", "grup", "ram", "disk", "cpu", "gpu", "saran", "ssd", "catatSyarat", "catat", "catatWin", "lewat", "steam", "aac", "aacStatus"],
        _ => return Err("jenis harus game, game_baru, os, os_baru, seri_prosesor, seri_grafis, skor, aplikasi, aplikasi_baru, jalur, kebiasaan, kebiasaan_baru, atau setelan".into()),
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
        _ if !g.ada(false, sasaran)? => return Err(format!("{jenis} \"{sasaran}\" nggak ada di database").into()),
        _ => {}
    }

    let mut bersih = json!({});
    let mut salah = Vec::new();
    for (k, v) in asal {
        if !boleh.contains(&k.as_str()) {
            salah.push(format!("kolom \"{k}\" nggak dikenal. Yang boleh: {}", boleh.join(", ")));
            continue;
        }
        match if k == "saran" { syarat(v) } else { kolom(k, v) } {
            Ok(v) => bersih[k] = v,
            Err(e) => salah.push(e.to_string()),
        }
    }
    rapi::cek(salah)?;
    if jenis == "game_baru" {
        if let (true, Some(n)) = (bersih["steam"].is_null(), nomor_steam(sumber)) {
            bersih["steam"] = json!(n);
        }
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

/// Seperti rapikan, tapi titik di akhir kalimat dibiarkan dan boleh lebih panjang.
pub fn kalimat(t: &str) -> String {
    let t: String = t.chars().filter(|c| !matches!(c, '<' | '>' | '"' | '`' | '&')).map(|c| if c.is_control() { ' ' } else { c }).collect();
    t.split_whitespace().collect::<Vec<_>>().join(" ").chars().take(320).collect()
}

/// "https://store.steampowered.com/app/550/" jadi 550
fn nomor_steam(sumber: &str) -> Option<u64> {
    sumber.strip_prefix("https://store.steampowered.com/app/")?.split(['/', '?']).next()?.parse().ok()
}

pub fn alamat_sah(u: &str) -> bool {
    u.starts_with("https://") && u.len() <= 300 && !u.contains(['"', '<', '>', ' '])
}

/// Situs pembuat prosesor dan kartu grafis cuma untuk mengecek nama, bukan syarat game.
pub fn situs_perangkat(u: &str) -> bool {
    let tuan = u.trim_start_matches("https://").split('/').next().unwrap_or("").to_ascii_lowercase();
    ["intel.com", "amd.com", "nvidia.com"].iter().any(|d| tuan == *d || tuan.ends_with(&format!(".{d}")))
}

/// Simpan usulan yang sudah diperiksa. Balasannya kalimat untuk pengusulnya.
/// Usulan game digabung dengan yang masih menunggu, lalu kolom yang sama dengan data sekarang dibuang.
pub fn ajukan(g: &Gudang, mut u: Usulan, paksa: bool) -> Result<String, Galat> {
    let game = u.jenis == "game";
    let lain = ["skor", "aplikasi", "jalur", "os", "kebiasaan", "setelan"].contains(&u.jenis.as_str());
    let antre = g.usulan_menunggu()?.into_iter().rfind(|a| a.jenis == u.jenis && a.sasaran == u.sasaran);
    if game || lain {
        if let Some(a) = antre.as_ref().filter(|a| a.isi["hapus"] != true && u.isi["hapus"] != true) {
            let mut isi = a.isi.clone();
            gabung(&mut isi, &u.isi);
            u.isi = isi;
        }
        let kini = sekarang(g, &u)?;
        buang_yang_sama(&mut u.isi, &kini);
        if u.isi.as_object().is_some_and(|i| i.is_empty()) {
            if let Some(a) = &antre {
                g.tandai_usulan(a.no, "diganti")?;
            }
            if game {
                g.tandai_dicek(&u.sasaran, "sama", "")?;
            }
            if u.jenis == "os" {
                g.sumber_dicek(&distro::sasaran_sumber(&u.sasaran))?;
            }
            return Ok("Nggak ada yang diusulkan, karena semua kolomnya sama dengan data sekarang.".to_string() + if game { " Sudah dicatat sebagai dicek." } else { "" });
        }
        // Salah satuan (skor 3DMark mentah, misalnya) biasanya ketahuan dari selisihnya
        if let (false, "skor", Some(l), Some(b)) = (paksa, u.jenis.as_str(), kini["nilai"].as_f64(), u.isi["nilai"].as_f64()) {
            if b > l * 2.0 || b < l / 2.0 {
                return Err(format!("nilai sekarang {l}, usulanmu {b}, bedanya lebih dari dua kali lipat. Cek lagi hitungannya di lihat_data id skor. Kalau yakin benar, kirim lagi dengan paksa true dan jelaskan di alasan").into());
            }
        }
    }
    if let Some(a) = antre.as_ref().filter(|a| a.isi == u.isi && a.sumber == u.sumber) {
        return Ok(format!("Usulan #{} dengan isi yang sama masih menunggu persetujuan pemilik web, jadi nggak perlu dikirim lagi.", a.no));
    }
    if !paksa && g.usulan_ditolak(&u.jenis, &u.sasaran)?.contains(&(u.isi.clone(), u.sumber.clone())) {
        if game {
            g.tandai_dicek(&u.sasaran, "sama", "usulan yang sama pernah ditolak")?;
        }
        return Ok("Nggak disimpan, karena pemilik web pernah menolak usulan dengan isi dan sumber yang persis sama.".into());
    }
    let no = g.simpan_usulan(&u)?;
    if game {
        g.tandai_dicek(&u.sasaran, "diusulkan", "")?;
    }
    let ganti = antre.map(|a| format!(" Menggantikan usulan #{}.", a.no)).unwrap_or_default();
    Ok(format!("Usulan #{no} tersimpan dan menunggu persetujuan pemilik web.{ganti} Isinya: {}", u.isi))
}

/// Data yang dipakai sekarang untuk sasaran usulan ini
fn sekarang(g: &Gudang, u: &Usulan) -> Result<Value, Galat> {
    if u.jenis == "game" { Ok(g.data_game(&u.sasaran)?.unwrap_or_default()) } else if u.jenis == "os" { distro::sekarang(g, &u.sasaran) } else if u.jenis == "setelan" { Ok(g.setelan(&u.sasaran)?.unwrap_or_default()) } else if u.jenis == "kebiasaan" { Ok(g.kebiasaan(&u.sasaran)?.unwrap_or_default()) } else { aplikasi::sekarang(g, &u.jenis, &u.sasaran) }
}

/// Isi lama untuk kolom yang diusulkan saja, supaya pemilik bisa membandingkan.
fn sebelumnya(isi: &Value, data: &Value) -> Value {
    let mut h = json!({});
    for (k, v) in isi.as_object().into_iter().flatten() {
        let d = &data[k.as_str()];
        h[k] = if v.is_object() && d.is_object() { sebelumnya(v, d) } else { d.clone() };
    }
    h
}

fn gabung(tujuan: &mut Value, baru: &Value) {
    for (k, v) in baru.as_object().into_iter().flatten() {
        if v.is_object() && tujuan[k].is_object() { gabung(&mut tujuan[k], v) } else { tujuan[k] = v.clone() }
    }
}

fn buang_yang_sama(isi: &mut Value, data: &Value) {
    let Some(isi) = isi.as_object_mut() else { return };
    isi.retain(|k, v| {
        let ada = &data[k.as_str()];
        if v.is_object() {
            buang_yang_sama(v, ada);
            return v.as_object().is_some_and(|o| !o.is_empty());
        }
        // 8 dan 8.0 angka yang sama, dan mengosongkan yang memang kosong bukan perubahan
        !(v == ada || v == "" && ada.is_null() || v.as_f64().is_some() && v.as_f64() == ada.as_f64())
    });
}

/// Seri prosesor atau kelompok grafis baru. Hasilnya sudah berbentuk sama dengan
/// isi backend/data/prosesor.json dan grafis.json, ditambah "pola" untuk mengenali namanya.
fn seri(g: &Gudang, prosesor: bool, id: &str, asal: &serde_json::Map<String, Value>) -> Result<Value, Galat> {
    let boleh: &[&str] = if prosesor { &["nama", "contoh", "sebutan", "pola", "grafis", "tenaga", "ddr"] } else { &["nama", "contoh", "sebutan", "pola", "merek", "bawaan", "kelas"] };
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
        let ddr: Vec<u64> = asal.get("ddr").map_or(vec![5], |d| d.as_array().into_iter().flatten().filter_map(Value::as_u64).collect());
        if ddr.is_empty() || !ddr.iter().all(|n| (1..=9).contains(n)) || !ddr.is_sorted_by(|a, b| a < b) {
            return Err("kolom ddr harus daftar angka berurutan, misalnya [4, 5]".into());
        }
        h["ddr"] = json!(ddr);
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
        "ssd" => v.as_bool().map(|b| json!(b)).ok_or_else(|| salah("harus true atau false")),
        "situs" => v.as_str().filter(|u| alamat_sah(u) && !situs_perangkat(u)).map(|u| json!(u)).ok_or_else(|| salah("harus alamat https halaman syarat gamenya")),
        "steam" => v.as_u64().filter(|n| *n > 0).map(|n| json!(n)).ok_or_else(|| salah("harus nomor app Steam")),
        _ => {
            let t = rapikan(v.as_str().ok_or_else(|| salah("harus teks"))?);
            let sah = match k {
                "grup" => GRUP.contains(&t.as_str()),
                "lewat" => LEWAT.contains(&t.as_str()),
                "aacStatus" => ["Supported", "Running", "Planned", "Broken", "Denied"].contains(&t.as_str()),
                "catat" | "catatSyarat" | "catatWin" | "aac" => true,   // kosong berarti dihapus
                _ => !t.is_empty(),
            };
            // "Batman™: Arkham" tanpa ™ jangan jadi "Batman : Arkham"
            let t = if k == "nama" { t.replace(" :", ":") } else { t };
            if sah { Ok(json!(t)) } else { Err(salah("nilainya nggak dikenal")) }
        }
    }
}

pub fn terima(g: &Gudang, u: &Usulan) -> Result<(), Galat> {
    match u.jenis.as_str() {
        // Halaman yang sudah kamu setujui jadi rujukan untuk pengecekan berikutnya
        "game" | "game_baru" => {
            let mut isi = u.isi.clone();
            if isi["situs"].is_null() {
                isi["situs"] = json!(u.sumber);
            }
            // Kolom opsional yang dikosongkan dihapus sekalian. "catat" selalu ada, jadi tetap teks kosong.
            for k in ["catatSyarat", "catatWin", "aac"] {
                if isi[k] == "" {
                    isi[k] = Value::Null;
                    if k == "aac" {
                        isi["aacStatus"] = Value::Null;
                    }
                } else if isi[k].is_null() {
                    isi.as_object_mut().map(|o| o.shift_remove(k));
                }
            }
            if u.jenis == "game" { g.terapkan_game(&u.sasaran, &isi)? } else { g.tambah_game(&u.sasaran, &isi)? }
            g.tandai_dicek(&u.sasaran, "diterima", "")?;
        }
        "setelan" => setelan::terapkan(g, &u.sasaran, &u.isi)?,
        "kebiasaan" | "kebiasaan_baru" => kebiasaan::terapkan(g, &u.sasaran, &u.isi)?,
        j if LAIN.contains(&j) => aplikasi::terapkan(g, j, &u.sasaran, &u.isi)?,
        "seri_prosesor" => g.tambah_prosesor(&u.sasaran, &u.isi)?,
        "seri_grafis" => g.tambah_grafis(&u.sasaran, &u.isi)?,
        _ => distro::terapkan(g, &u.jenis, &u.sasaran, &u.isi, &u.sumber)?,
    }
    g.tandai_usulan(u.no, "diterima")
}

/// `usulan`, `usulan terima <nomor>`, `usulan tolak <nomor>`, `usulan hapus <os|game|aplikasi|kebiasaan> <id>`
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
                let kini = if u.isi["hapus"] == true { Value::Null } else { sekarang(g, u)? };
                let dulu = if kini.is_null() { String::new() } else { format!("\n   dulu   : {}", sebelumnya(&u.isi, &kini)) };
                println!("#{} {} {}\n   isi    : {}{dulu}\n   sumber : {}\n   alasan : {}", u.no, u.jenis, u.sasaran, u.isi, u.sumber, u.alasan);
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
        Some("hapus") => {
            let (jenis, id) = (arg.get(1).ok_or("tulis os, game, aplikasi, atau kebiasaan")?, arg.get(2).ok_or("tulis id-nya")?);
            g.hapus(jenis, id)?;
            println!("{jenis} {id} dihapus.");
        }
        Some(_) => return Err("pilihannya: terima <nomor>, tolak <nomor>, atau hapus <os|game|aplikasi|kebiasaan> <id>".into()),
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
            ("os", "mx", json!({ "ram": 900 }), s),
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
        let b = periksa(&g, "game_baru", "batman", &json!({ "nama": "Batman\u{2122}: Arkham", "grup": "Santai dan petualangan", "lewat": "proton" }), "https://store.steampowered.com/app/208650/", "").unwrap();
        assert_eq!((b.isi["nama"].as_str(), b.isi["steam"].as_u64()), (Some("Batman: Arkham"), Some(208650)));
    }

    #[test]
    fn usulan_nggak_dobel_dan_yang_sama_dibuang() {
        let g = Gudang::buka(":memory:").unwrap();
        let s = "https://contoh.id/syarat";
        let kirim = |isi: Value| ajukan(&g, periksa(&g, "game", "genshin", &isi, s, "tes").unwrap(), false).unwrap();
        let antre = || g.usulan_menunggu().unwrap();
        let data = g.data_game("genshin").unwrap().unwrap();
        assert!(kirim(json!({ "ram": data["ram"], "saran": { "ram": data["saran"]["ram"] } })).starts_with("Nggak ada"));
        kirim(json!({ "ram": data["ram"], "disk": 40, "cpu": "Salah 1" }));
        assert_eq!(antre()[0].isi, json!({ "disk": 40.0, "cpu": "Salah 1" }));
        let lama = antre()[0].no;
        assert!(g.giliran_cek(20, true).unwrap().iter().all(|x| x["id"] != "genshin"));
        // Ralat ke nilai sekarang ikut membuang angka lama yang masih menunggu
        kirim(json!({ "ssd": true, "cpu": data["cpu"] }));
        assert_eq!((antre().len(), &antre()[0].isi), (1, &json!({ "disk": 40.0, "ssd": true })));
        assert!(perintah(&g, &["terima".into(), lama.to_string()]).is_err());   // nomor lama nggak bisa diterima
        let no = antre()[0].no;
        assert!(kirim(json!({ "ssd": true })).contains("masih menunggu"));
        perintah(&g, &["tolak".into(), no.to_string()]).unwrap();
        assert!(kirim(json!({ "ssd": true, "disk": 40 })).contains("pernah menolak"));
        assert!(antre().is_empty());
        // Sumber yang beda dianggap usulan baru, dan alamatnya saja juga bisa diralat
        ajukan(&g, periksa(&g, "game", "genshin", &json!({ "ssd": true, "disk": 40 }), "https://lain.id/", "").unwrap(), false).unwrap();
        assert_eq!(antre().len(), 1);
        perintah(&g, &["tolak".into(), antre()[0].no.to_string()]).unwrap();
        kirim(json!({ "situs": "https://resmi.id/syarat", "nama": "Genshin Baru" }));
        perintah(&g, &["terima".into(), antre()[0].no.to_string()]).unwrap();
        assert_eq!(g.data_game("genshin").unwrap().unwrap()["situs"], "https://resmi.id/syarat");
        assert_eq!(g.data_game("genshin").unwrap().unwrap()["nama"], "Genshin Baru");
        // Semua kolom bisa diganti, dan catatan bisa dikosongkan
        let terima_satu = |isi: Value| {
            kirim(isi);
            perintah(&g, &["terima".into(), antre()[0].no.to_string()]).unwrap();
            g.data_game("genshin").unwrap().unwrap()
        };
        let d = terima_satu(json!({ "grup": "Kompetitif", "catatWin": "tes", "catatSyarat": "tes", "aac": "Genshin", "aacStatus": "Running" }));
        assert_eq!((&d["grup"], &d["catatWin"], &d["catatSyarat"], &d["aac"], &d["nama"]), (&json!("Kompetitif"), &json!("tes"), &json!("tes"), &json!("Genshin"), &json!("Genshin Baru")));
        let d = terima_satu(json!({ "catat": "", "catatWin": "", "catatSyarat": "", "aac": "" }));
        assert_eq!(d["catat"], "");
        assert!(["catatWin", "catatSyarat", "aac", "aacStatus"].iter().all(|k| d.get(*k).is_none()));
        assert!(kirim(json!({ "catatSyarat": "" })).starts_with("Nggak ada"));
        assert!(periksa(&g, "game", "genshin", &json!({ "nama": "" }), s, "").is_err());
        assert!(periksa(&g, "game", "genshin", &json!({ "ram": 9 }), "https://www.intel.com/x", "").is_err());
        assert!(!situs_perangkat("https://bukanintel.com/") && situs_perangkat("https://ark.intel.com/x"));
        // Yang baru dicek nggak ditawarkan lagi selama seminggu, kecuali diminta
        assert!(g.giliran_cek(50, false).unwrap().iter().all(|x| x["id"] != "genshin"));
        assert!(g.giliran_cek(50, true).unwrap().iter().any(|x| x["id"] == "genshin"));
        // Yang baru dicek pindah ke giliran paling akhir
        let depan = g.giliran_cek(1, true).unwrap()[0]["id"].as_str().unwrap().to_string();
        g.tandai_dicek(&depan, "sama", "").unwrap();
        assert_eq!(g.giliran_cek(50, true).unwrap().last().unwrap()["id"], depan.as_str());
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
