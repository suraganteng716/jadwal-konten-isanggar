# Pengingat Upload Harian — vector.isanggar.com

Jadwal otomatis GitHub Actions setiap hari jam **19:00 WIB** (`0 12 * * *` UTC) yang mengirim notifikasi ke HP Android melalui aplikasi **ntfy**.

## Status Pengaturan
- Secret `NTFY_TOPIC`: sudah terpasang
- Jadwal otomatis: `.github/workflows/daily_reminder.yml` (19:00 WIB setiap hari)
- Skrip pengingat: `upload_reminder/notify.py`
- Daftar konten: `upload_reminder/content_schedule.json`
- Stok gambar: `gambar/`

## Opsional: Pratinjau Foto di Notifikasi Android
Jika repo diubah ke **Public**, buka `.github/workflows/daily_reminder.yml`, hapus tanda `#` pada baris `IMAGE_BASE_URL`, dan sesuaikan ke:
```yaml
IMAGE_BASE_URL: "https://raw.githubusercontent.com/suraganteng716/jadwal-konten-isanggar/main/gambar"
```
