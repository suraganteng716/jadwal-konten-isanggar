#!/usr/bin/env python3
"""
Pengingat otomatis harian upload gambar/video (19:00 WIB) ke HP Android.
- Jika gambar/harian/daily_meta.json tersedia (hasil Paper.js + Groq/Gemini),
  notifikasi otomatis memakai kutipan & caption terbaru hari ini.
- Mendukung ntfy.sh (Android) dan Telegram Bot (opsional).
"""

import argparse
import json
import os
import sys
import urllib.request
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

TZ = ZoneInfo("Asia/Jakarta")
ROOT = Path(__file__).resolve().parent.parent
SCHEDULE_FILE = Path(__file__).with_name("content_schedule.json")
DAILY_META_FILE = ROOT / "gambar" / "harian" / "daily_meta.json"
START_DATE_STR = os.environ.get("START_DATE", "2026-12-25")
REPO_VIEW_URL = os.environ.get(
    "REPO_VIEW_URL",
    "https://github.com/suraganteng716/jadwal-konten-isanggar/blob/main/gambar/harian/daily_post.jpg",
)


def load_today_item(now: datetime) -> tuple[dict, int]:
    items = json.loads(SCHEDULE_FILE.read_text(encoding="utf-8"))
    start_date = datetime.strptime(START_DATE_STR, "%Y-%m-%d").date()
    delta_days = (now.date() - start_date).days
    index = delta_days % len(items)
    return items[index], delta_days + 1


def build_message(now: datetime) -> tuple[str, str, str]:
    if DAILY_META_FILE.exists():
        meta = json.loads(DAILY_META_FILE.read_text(encoding="utf-8"))
        title = f"Gambar Harian Siap Upload! ({meta.get('date', now.strftime('%Y-%m-%d'))})"
        body = (
            f"Jadwal: {now.strftime('%d/%m/%Y')} - 19:00 WIB\n"
            f"Tema: {meta.get('tag', 'INSPIRASI')} ({meta.get('palette', '-')})\n"
            f"Sumber teks: {meta.get('source', '-')}\n\n"
            f"Kutipan:\n\"{meta.get('quote', '')}\"\n\n"
            f"Caption siap copy:\n{meta.get('caption', '')}\n\n"
            f"Lihat/download gambar:\n{REPO_VIEW_URL}"
        )
        return title, body, "harian/daily_post.jpg"

    item, day_number = load_today_item(now)
    title = f"Waktunya Upload Konten! (Hari #{day_number})"
    body = (
        f"Jadwal: {now.strftime('%d/%m/%Y')} - 19:00 WIB\n"
        f"Konten: {item['title']}\n"
        f"Format: {item['type']}\n"
        f"File: {item['file']}\n\n"
        f"Ide caption: {item['caption_hint']}\n"
        f"Link promo (taruh di komentar): https://vector.isanggar.com"
    )
    return title, body, item["file"]


def send_ntfy(
    topic: str,
    title: str,
    body: str,
    server: str = "https://ntfy.sh",
    click_url: str = "",
    attach_url: str = "",
) -> None:
    url = f"{server.rstrip('/')}/{topic}"
    headers = {
        "Title": title,
        "Priority": "high",
        "Tags": "art,rocket",
        "Click": click_url or REPO_VIEW_URL,
    }
    if attach_url:
        headers["Attach"] = attach_url
    req = urllib.request.Request(
        url,
        data=body.encode("utf-8"),
        method="POST",
        headers=headers,
    )
    with urllib.request.urlopen(req, timeout=15) as resp:
        print(f"[ntfy] Terkirim! Status HTTP {resp.status}")


def send_telegram(bot_token: str, chat_id: str, title: str, body: str) -> None:
    url = f"https://api.telegram.org/bot{bot_token}/sendMessage"
    payload = json.dumps({"chat_id": chat_id, "text": f"{title}\n\n{body}"}).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=payload,
        method="POST",
        headers={"Content-Type": "application/json"},
    )
    with urllib.request.urlopen(req, timeout=15) as resp:
        print(f"[telegram] Terkirim! Status HTTP {resp.status}")


def main() -> int:
    parser = argparse.ArgumentParser(description="Kirim pengingat upload konten ke Android.")
    parser.add_argument("--dry-run", action="store_true", help="Tampilkan pesan saja tanpa mengirim.")
    parser.add_argument("--date", help="Simulasi tanggal tertentu (YYYY-MM-DD).")
    args = parser.parse_args()

    if args.date:
        now = datetime.strptime(args.date, "%Y-%m-%d").replace(hour=19, minute=0, tzinfo=TZ)
    else:
        now = datetime.now(TZ)

    title, body, file_rel = build_message(now)
    image_base_url = os.environ.get("IMAGE_BASE_URL", "").strip()
    attach_url = f"{image_base_url.rstrip('/')}/{file_rel}" if image_base_url else ""

    if args.dry_run:
        print("=== PREVIEW NOTIFIKASI (DRY RUN) ===")
        print(f"JUDUL: {title}")
        if attach_url:
            print(f"LAMPIRAN FOTO: {attach_url}")
        print(body)
        return 0

    ntfy_topic = os.environ.get("NTFY_TOPIC", "").strip()
    tg_token = os.environ.get("TELEGRAM_BOT_TOKEN", "").strip()
    tg_chat = os.environ.get("TELEGRAM_CHAT_ID", "").strip()

    sent = False
    if ntfy_topic:
        ntfy_server = os.environ.get("NTFY_SERVER", "https://ntfy.sh")
        send_ntfy(
            ntfy_topic,
            title,
            body,
            ntfy_server,
            click_url=REPO_VIEW_URL,
            attach_url=attach_url,
        )
        sent = True

    if tg_token and tg_chat:
        send_telegram(tg_token, tg_chat, title, body)
        sent = True

    if not sent:
        print(
            "Belum ada kanal notifikasi yang diisi. Gunakan --dry-run untuk pratinjau.",
            file=sys.stderr,
        )
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
