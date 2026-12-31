"""Perintah /usulan, /terima, /tolak, /hapus, dan /aturan. Dijalankan langsung, tanpa lewat AI."""
import subprocess


def jalankan(perintah, *arg):
    program = ["sudo", "-n", "-u", "pasangos", f"/usr/local/bin/pasang-os-apa-{perintah}"]
    try:
        h = subprocess.run([*program, *arg], capture_output=True, text=True, timeout=20)
    except (OSError, subprocess.TimeoutExpired) as e:
        return f"Gagal menjalankan: {e}"
    if h.returncode == 0:
        return h.stdout.strip() or "Selesai."
    return "Gagal: " + (h.stderr or h.stdout).strip().removeprefix("Error: ").strip('"').replace('\\"', '"')


def lihat(_teks):
    isi = jalankan("usulan").split("\n\nCek sumbernya dulu")[0]
    return isi + "\n\nBuka sumbernya dulu, lalu /terima nomor atau /tolak nomor" if isi.startswith("#") else isi


def putuskan(tindakan):
    def f(teks):
        nomor = [n.lstrip("#") for n in teks.replace(",", " ").split()]
        if not nomor or len(nomor) > 20 or not all(n.isascii() and n.isdigit() for n in nomor):
            return f"Tulis nomornya, misalnya /{tindakan} 3 atau /{tindakan} 3 4 5. Daftarnya ada di /usulan."
        return "\n".join(jalankan("usulan", tindakan, n) for n in dict.fromkeys(nomor))
    return f


def hapus(teks):
    arg = teks.split()
    if len(arg) != 2 or arg[0] not in ("os", "game", "aplikasi", "kebiasaan") or not (arg[1].isascii() and arg[1].isalnum()):
        return "Tulis jenis dan id-nya, misalnya /hapus os manjaro atau /hapus game rdr2. Ini nggak bisa dibatalkan."
    return jalankan("usulan", "hapus", *arg)


def aturan(teks):
    arg = teks.split()
    hasil = jalankan("aturan", *arg)
    if arg:
        return hasil
    return hasil + "\n\nUbah dengan:\n/aturan tambah teksnya\n/aturan ubah 3 teks barunya\n/aturan hapus 3\n/aturan bawaan yakin"


def register(ctx):
    ctx.register_command("usulan", lihat, description="Lihat usulan data yang menunggu")
    ctx.register_command("terima", putuskan("terima"), description="Terima usulan", args_hint="<nomor>")
    ctx.register_command("tolak", putuskan("tolak"), description="Tolak usulan", args_hint="<nomor>")
    ctx.register_command("hapus", hapus, description="Hapus OS, game, aplikasi, atau kebiasaan", args_hint="<jenis> <id>")
    ctx.register_command("aturan", aturan, description="Lihat atau ubah aturan kerja AI", args_hint="[tambah|ubah|hapus]")
