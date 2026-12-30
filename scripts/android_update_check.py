"""Cài APK cũ, mở app vài lần và xem app có chuyển sang bản vừa phát hành không.

Dùng: python3 scripts/android_update_check.py app-release.apk <mã native> <commit> thu-muc-ket-qua
"""
import json
import re
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

PACKAGE = "com.louisgolf.foundations"
URL = json.loads(Path("app.json").read_text(encoding="utf-8"))["expo"]["updates"]["url"]
apk, runtime, commit, out = sys.argv[1], sys.argv[2], sys.argv[3], Path(sys.argv[4])
out.mkdir(parents=True, exist_ok=True)


def adb(*args, check=True):
    return subprocess.run(["adb", *args], check=check, capture_output=True).stdout


def published():
    req = urllib.request.Request(URL, headers={"expo-platform": "android", "expo-runtime-version": runtime})
    with urllib.request.urlopen(req, timeout=30) as res:
        return json.loads(res.read()) if res.status == 200 else None


# GitHub Pages giữ bản cũ trong bộ nhớ đệm tối đa khoảng 10 phút
end = time.time() + 13 * 60
while True:
    manifest = published()
    if manifest and manifest["metadata"]["commit"] == commit:
        break
    if time.time() > end:
        raise SystemExit(f"Máy chủ chưa trả bản của commit {commit}, đang trả: {manifest and manifest['metadata']}")
    time.sleep(20)
want = manifest["id"]
print("Bản cần nhận:", want, flush=True)

adb("shell", "settings", "put", "global", "hide_error_dialogs", "1")
adb("install", "-r", apk)
adb("logcat", "-c", check=False)
seen = []
try:
    for _ in range(8):
        adb("shell", "am", "force-stop", PACKAGE)
        adb("shell", "am", "start", "-W", "-n", f"{PACKAGE}/.MainActivity")
        time.sleep(30)
        log = adb("logcat", "-d", check=False).decode("utf-8", "replace")
        seen = re.findall(r"\[app-update\] (\w+) ([0-9a-f-]{36})", log)
        print("App đang chạy:", seen[-1:] or "chưa rõ", flush=True)
        if seen and seen[-1] == ("downloaded", want):
            break
    else:
        raise SystemExit(f"App không nhận bản mới. Đã chạy: {seen}")
    adb("shell", "uiautomator", "dump", "/sdcard/ui.xml", check=False)
    ui = adb("shell", "cat", "/sdcard/ui.xml", check=False).decode("utf-8", "replace")
    # Máy ảo cài tiếng Anh nên app mở bằng tiếng Anh
    if "Tiếp tục với Google" not in ui and "Continue with Google" not in ui:
        raise SystemExit("App nhận bản mới nhưng không hiện màn hình đăng nhập")
    print("OK: app tự nhận bản mới và mở bình thường")
finally:
    (out / "man-hinh.png").write_bytes(adb("exec-out", "screencap", "-p"))
    (out / "logcat.txt").write_bytes(adb("logcat", "-d", check=False))
