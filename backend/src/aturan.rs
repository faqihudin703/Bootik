//! Aturan kerja untuk AI yang memeriksa data. AI membacanya lewat alat `baca_aturan`,
//! tapi cuma pemilik web yang bisa mengubahnya lewat `aturan tambah|ubah|hapus`.

use crate::{db::Gudang, Galat};

/// Dipakai selama pemilik belum mengubah apa-apa.
const BAWAAN: &[&str] = &[
    "Selesaikan satu game sampai diusulkan atau ditandai, baru pindah ke game berikutnya. Jangan memakai angka dari game sebelumnya.",
    "Pakai syarat versi PC Windows, bukan HP, Mac, atau konsol.",
    "Yang dianggap resmi cuma situs penerbit atau pengembangnya dan halaman Steam gamenya. Blog, wiki, forum, toko voucher, dan situs penggemar nggak boleh. Domain yang memuat nama game belum tentu resmi, misalnya nikke.gg itu situs penggemar.",
    "Jangan menebak. Kolom yang nggak tertulis di sumber jangan diisi.",
    "Di alasan, wajib kutip kalimat asli dari halaman, bukan penjelasanmu sendiri. Contoh: Memory: 8 GB, Storage: 10 GB. Di sumber, tulis alamat halaman tempat syaratnya ditemukan.",
    "Kalau tipe prosesor atau kartu grafis terlihat kurang lengkap atau nggak lazim, cek namanya di situs resmi Intel, AMD, atau NVIDIA lalu pakai nama yang benar. Kolom sumber tetap halaman syarat gamenya.",
    "Baca juga catatan tambahan di syaratnya. Isi ssd dengan true cuma kalau SSD tertulis di syarat MINIMUM. Kalau cuma disarankan, tulis di catatSyarat. Hal lain yang mengubah arti syarat, misalnya khusus mode VR, juga ditulis singkat di catatSyarat. Kolom catat cuma untuk hal soal Linux.",
    "CEK GAME: buka alamat di kolom situs dan baca sampai habis, termasuk tabel dan bagian yang disarankan. Kalau ada kolom yang belum ketemu, cari di domain resmi yang sama, paling banyak 3 halaman tambahan.",
    "CEK GAME: kalau beberapa halaman resmi isinya beda, pakai yang paling baru. Abaikan halaman yang masih menyebut Windows XP atau Windows 7 sebagai syarat utama, kecuali itu satu-satunya halaman resmi.",
    "CEK GAME: bandingkan ram, disk, cpu, gpu, lalu saran ram, disk, cpu, gpu. Nama umum seperti Core i5 dianggap berbeda kalau sumbernya menyebut tipe lengkap.",
    "CEK GAME: kalau ada yang kosong atau berbeda, panggil usulkan sekali dengan kolom yang berbeda saja. Kalau semuanya sama atau nggak ketemu, panggil tandai_dicek.",
    "CEK GAME: giliran_cek cuma memberi daftar. Setelah itu langsung kerjakan semua game di daftar sampai diusulkan atau ditandai, tanpa menunggu disuruh lagi.",
    "GAME BARU: panggil lihat_data tanpa id dulu, dan lewati game yang sudah ada.",
    "GAME BARU: buka https://store.steampowered.com/api/appdetails?appids=NOMOR&l=english. Pastikan name cocok dan type-nya game, bukan DLC atau demo. Ambil syaratnya dari pc_requirements dan isi kolom steam.",
    "GAME BARU: kalau platforms.linux true, isi lewat dengan native. Kalau false, buka https://www.protondb.com/api/v1/reports/summaries/NOMOR.json. Tier platinum, gold, atau silver berarti proton, borked berarti blokir. Tier lain atau halamannya nggak ada, jangan diusulkan, laporkan saja.",
    "GAME BARU: untuk game online kompetitif, cek areweanticheatyet.com. Status Denied atau Broken berarti blokir walaupun ProtonDB bagus. Isi aac dan aacStatus sesuai situs itu.",
    "GAME BARU: jangan isi lewat dengan sober, fortnite, atau dwproton. Sumbernya https://store.steampowered.com/app/NOMOR/.",
    "OS: lihat_data id os dulu dan ikuti caranya. Angka RAM dan disk dari dokumentasi resmi distronya. Jangan menaikkan nilai guna supaya distronya menang, dan jangan menambah edisi desktop yang nggak ada di halaman unduhnya.",
    "KEBIASAAN: lihat_data id kebiasaan dulu. Kebiasaan baru dibentuk dari campuran kebiasaan dasar, jangan mengarang nilai per OS. Tambah atau ubah cuma kalau pemilik web yang minta.",
    "SKOR: lihat_data id skor dulu dan ikuti cara menghitungnya. Untuk skor, technical.city dan notebookcheck.net boleh jadi sumber. Di alasan, tulis skor 3DMark aslinya dan hitungannya.",
    "APLIKASI: untuk jalur pengganti, buka situs resmi aplikasinya dan pastikan masih ada versi Linux-nya. Untuk Wine, sumbernya appdb.winehq.org atau codeweavers.com.",
    "Kalau pemilik web meminta mengubah kolom tertentu, isi CUMA kolom itu. Jangan menambah kolom lain, walaupun terlihat berbeda.",
    "Di akhir, tulis daftar singkat: game, hasil, kolom yang berubah, kolom yang nggak ketemu, dan alamat yang dibuka.",
];

pub fn daftar(g: &Gudang) -> Result<Vec<String>, Galat> {
    Ok(match g.meta("aturan")? {
        Some(j) => serde_json::from_str(&j)?,
        None => BAWAAN.iter().map(|s| s.to_string()).collect(),
    })
}

/// Bentuk yang dibaca AI dan ditampilkan ke pemilik.
pub fn tulis(g: &Gudang) -> Result<String, Galat> {
    Ok(daftar(g)?.iter().enumerate().map(|(i, a)| format!("{}. {a}", i + 1)).collect::<Vec<_>>().join("\n"))
}

/// `aturan`, `aturan tambah <teks>`, `aturan ubah <nomor> <teks>`, `aturan hapus <nomor>`, `aturan bawaan yakin`
pub fn perintah(g: &Gudang, arg: &[String]) -> Result<String, Galat> {
    let mut semua = daftar(g)?;
    let teks = |mulai: usize| -> Result<String, Galat> {
        let t = arg.get(mulai..).unwrap_or(&[]).join(" ");
        let t = t.split(|c: char| c.is_control() || c.is_whitespace()).filter(|k| !k.is_empty()).collect::<Vec<_>>().join(" ");
        if (10..=500).contains(&t.chars().count()) { Ok(t) } else { Err("aturannya harus 10 sampai 500 huruf".into()) }
    };
    let nomor = |ada: usize| -> Result<usize, Galat> {
        arg.get(1).and_then(|n| n.parse::<usize>().ok()).filter(|n| (1..=ada).contains(n)).ok_or_else(|| format!("tulis nomor aturannya, 1 sampai {ada}").into())
    };
    let pesan = match arg.first().map(String::as_str) {
        None => return tulis(g),
        Some("tambah") => {
            if semua.len() >= 40 {
                return Err("aturannya sudah 40, hapus atau gabungkan dulu".into());
            }
            semua.push(teks(1)?);
            format!("Aturan {} ditambahkan: {}", semua.len(), semua[semua.len() - 1])
        }
        Some("ubah") => {
            let n = nomor(semua.len())?;
            let lama = std::mem::replace(&mut semua[n - 1], teks(2)?);
            format!("Aturan {n} diubah.\nLama: {lama}\nBaru: {}", semua[n - 1])
        }
        Some("hapus") => {
            let n = nomor(semua.len())?;
            format!("Aturan {n} dihapus: {}\nNomor di bawahnya ikut naik satu.", semua.remove(n - 1))
        }
        Some("bawaan") => {
            if arg.get(1).map(String::as_str) != Some("yakin") {
                return Err("semua perubahanmu akan hilang. Kalau setuju, tulis: aturan bawaan yakin".into());
            }
            g.hapus_meta("aturan")?;
            return Ok(format!("Kembali ke {} aturan bawaan.", BAWAAN.len()));
        }
        Some(_) => return Err("pilihannya: tambah <teks>, ubah <nomor> <teks>, hapus <nomor>, atau bawaan".into()),
    };
    g.simpan_meta("aturan", &serde_json::to_string(&semua)?)?;
    Ok(pesan)
}

#[cfg(test)]
mod tes {
    use super::*;

    #[test]
    fn aturan_bisa_diubah_dan_dikembalikan() {
        let g = Gudang::buka(":memory:").unwrap();
        let p = |a: &str| perintah(&g, &a.split(' ').map(String::from).collect::<Vec<_>>());
        let n = BAWAAN.len();
        p("tambah Untuk lol, jangan ubah\nprosesornya.").unwrap();
        assert_eq!(daftar(&g).unwrap()[n], "Untuk lol, jangan ubah prosesornya.");
        p(&format!("ubah {} Untuk lol, prosesornya sudah benar.", n + 1)).unwrap();
        assert_eq!(daftar(&g).unwrap()[n], "Untuk lol, prosesornya sudah benar.");
        p("hapus 1").unwrap();
        assert_eq!(daftar(&g).unwrap()[0], BAWAAN[1]);
        for salah in ["hapus 0", "hapus 99", "hapus x", "ubah 1", "tambah pendek", "bawaan", "apa"] {
            assert!(p(salah).is_err(), "{salah}");
        }
        assert_eq!(daftar(&g).unwrap().len(), n);
        p("bawaan yakin").unwrap();
        assert_eq!(daftar(&g).unwrap(), BAWAAN);
    }
}
