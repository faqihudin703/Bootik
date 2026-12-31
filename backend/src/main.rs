//! Backend kecil untuk Bootik.
//!
//! Perintah:
//!   pasang-os-apa                    jalankan server
//!   pasang-os-apa cek                bandingkan data dengan situs resminya
//!   pasang-os-apa cek --terapkan     sama, lalu langsung pakai angka yang berubah
//!   pasang-os-apa cek --otomatis     sama seperti pengecekan harian (lihat cek.rs)
//!   pasang-os-apa usulan             lihat usulan data yang menunggu, lalu terima atau tolak
//!   pasang-os-apa aturan             lihat atau ubah aturan kerja AI (lihat aturan.rs)
//!   pasang-os-apa mcp                server MCP untuk aplikasi AI (lihat mcp.rs)
//!   pasang-os-apa ekspor <berkas>    tulis salinan statis untuk web/
//!
//! Pengaturan lewat environment: ALAMAT, DB, WEB, CEK_HARI (0 = mati).

mod aplikasi;
mod aturan;
mod cek;
mod db;
mod distro;
mod mcp;
mod kebiasaan;
mod rapi;
mod setelan;
mod usulan;

use std::{env, sync::Arc, time::Duration};

use axum::{
    extract::{DefaultBodyLimit, Path, State},
    http::{header, HeaderValue, StatusCode},
    response::{IntoResponse, Response},
    routing::{get, post},
    Json, Router,
};
use serde_json::{json, Value};
use tower_http::{services::ServeDir, set_header::SetResponseHeaderLayer};

type Galat = Box<dyn std::error::Error + Send + Sync>;

fn atur(nama: &str, bawaan: &str) -> String {
    env::var(nama).unwrap_or_else(|_| bawaan.to_string())
}

#[tokio::main]
async fn main() -> Result<(), Galat> {
    let arg: Vec<String> = env::args().skip(1).collect();
    let gudang = Arc::new(db::Gudang::buka(&atur("DB", "pasang-os-apa.db"))?);

    match arg.first().map(String::as_str) {
        None => layani(gudang).await,
        Some("cek") => {
            let mode = match arg.get(1).map(String::as_str) {
                None => cek::Mode::Lapor,
                Some("--terapkan") => cek::Mode::Terapkan,
                Some("--otomatis") => cek::Mode::Otomatis,
                Some(lain) => return Err(format!("pilihan \"{lain}\" nggak dikenal").into()),
            };
            tokio::task::spawn_blocking(move || cek::jalankan(&gudang, mode)).await?
        }
        Some("usulan") => usulan::perintah(&gudang, &arg[1..]),
        Some("aturan") => {
            println!("{}", aturan::perintah(&gudang, &arg[1..])?);
            Ok(())
        }
        Some("mcp") => tokio::task::spawn_blocking(move || mcp::layani(&gudang)).await?,
        Some("ekspor") => {
            let berkas = arg.get(1).ok_or("tulis nama berkasnya, misalnya ../web/js/data/statis.js")?;
            let isi = format!(
                "/* Dibuat otomatis: cargo run -- ekspor {berkas}\n   Jangan diubah langsung, ubah backend/data/ lalu ekspor lagi. */\nexport default {};\n",
                serde_json::to_string(&gudang.semua()?)?
            );
            std::fs::write(berkas, isi)?;
            println!("Tersimpan di {berkas}");
            Ok(())
        }
        Some(lain) => Err(format!("perintah \"{lain}\" nggak dikenal. Pilihannya: cek, usulan, aturan, mcp, ekspor").into()),
    }
}

async fn layani(gudang: Arc<db::Gudang>) -> Result<(), Galat> {
    let alamat = atur("ALAMAT", "127.0.0.1:8080");
    let hari: u64 = atur("CEK_HARI", "1").parse().map_err(|_| "CEK_HARI harus angka")?;
    if hari > 0 {
        tokio::spawn(cek_berkala(gudang.clone(), hari));
    }

    let app = Router::new()
        .route("/api/sehat", get(|| async { "ok" }))
        .route("/api/data", get(ambil_data))
        .route("/api/hasil", post(simpan_hasil))
        .route("/api/hasil/{kode}", get(ambil_hasil))
        .route("/api/{*lain}", get(|| async { StatusCode::NOT_FOUND }))
        .fallback_service(ServeDir::new(atur("WEB", "../web")))
        .layer(DefaultBodyLimit::max(4096))
        .layer(SetResponseHeaderLayer::if_not_present(
            header::X_CONTENT_TYPE_OPTIONS,
            HeaderValue::from_static("nosniff"),
        ))
        .layer(SetResponseHeaderLayer::if_not_present(
            header::CACHE_CONTROL,
            HeaderValue::from_static("no-cache"),
        ))
        .with_state(gudang.clone());

    let telinga = tokio::net::TcpListener::bind(&alamat).await?;
    println!("Buka http://{}", telinga.local_addr()?);
    axum::serve(telinga, app)
        .with_graceful_shutdown(diminta_berhenti())
        .await?;
    gudang.rapatkan()?;
    // Pengecekan harian yang masih jalan nggak perlu ditunggu
    std::process::exit(0)
}

/// Ctrl+C, atau SIGTERM dari systemctl stop
async fn diminta_berhenti() {
    #[cfg(unix)]
    if let Ok(mut term) = tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate()) {
        tokio::select! { _ = tokio::signal::ctrl_c() => {}, _ = term.recv() => {} }
        return;
    }
    let _ = tokio::signal::ctrl_c().await;
}

/// Cek ulang data kalau pengecekan terakhir sudah `hari` hari yang lalu.
/// Dilihat tiap jam, jadi server yang baru dinyalakan langsung mengejar,
/// dan pengecekan yang gagal karena internet mati dicoba lagi.
async fn cek_berkala(gudang: Arc<db::Gudang>, hari: u64) {
    loop {
        let g = gudang.clone();
        let _ = tokio::task::spawn_blocking(move || {
            let _ = g.bersihkan_hasil();
            if g.perlu_cek(hari).unwrap_or(false) {
                if let Err(e) = cek::jalankan(&g, cek::Mode::Otomatis) {
                    eprintln!("Pengecekan gagal: {e}");
                }
            }
        })
        .await;
        tokio::time::sleep(Duration::from_secs(3600)).await;
    }
}

fn galat(e: Galat) -> Response {
    eprintln!("Galat: {e}");
    StatusCode::INTERNAL_SERVER_ERROR.into_response()
}

async fn ambil_data(State(g): State<Arc<db::Gudang>>) -> Response {
    match g.semua() {
        Ok(d) => Json(d).into_response(),
        Err(e) => galat(e),
    }
}

async fn simpan_hasil(State(g): State<Arc<db::Gudang>>, Json(isi): Json<Value>) -> Response {
    let Some(bersih) = db::saring_jawaban(&isi) else {
        return StatusCode::UNPROCESSABLE_ENTITY.into_response();
    };
    match g.simpan_hasil(&bersih) {
        Ok(Some(kode)) => (StatusCode::CREATED, Json(json!({ "kode": kode }))).into_response(),
        Ok(None) => StatusCode::INSUFFICIENT_STORAGE.into_response(),
        Err(e) => galat(e),
    }
}

async fn ambil_hasil(State(g): State<Arc<db::Gudang>>, Path(kode): Path<String>) -> Response {
    match g.ambil_hasil(&kode) {
        Ok(Some(d)) => Json(d).into_response(),
        Ok(None) => StatusCode::NOT_FOUND.into_response(),
        Err(e) => galat(e),
    }
}
