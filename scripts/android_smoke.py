"""Cài APK lên máy Android ảo, mở app và thử đăng nhập bằng tài khoản không tồn tại.

Dùng: python3 scripts/android_smoke.py app-release.apk thu-muc-ket-qua
"""
import re
import subprocess
import sys
import time
from pathlib import Path

PACKAGE = "com.louisgolf.foundations"
apk, out = sys.argv[1], Path(sys.argv[2])
out.mkdir(parents=True, exist_ok=True)


def adb(*args, check=True):
    return subprocess.run(["adb", *args], check=check, capture_output=True).stdout


def screen():
    adb("shell", "uiautomator", "dump", "/sdcard/ui.xml", check=False)
    return adb("shell", "cat", "/sdcard/ui.xml", check=False).decode("utf-8", "replace")


def shot(name):
    (out / f"{name}.png").write_bytes(adb("exec-out", "screencap", "-p"))


def wait_for(text, seconds=90):
    end = time.time() + seconds
    while time.time() < end:
        xml = screen()
        if text in xml:
            return xml
        time.sleep(2)
    raise SystemExit(f"Không thấy trên màn hình: {text}")


def tap(node):
    x1, y1, x2, y2 = map(int, re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', node).groups())
    adb("shell", "input", "tap", str((x1 + x2) // 2), str((y1 + y2) // 2))


def nodes(xml, pattern):
    return [n for n in re.findall(r"<node [^>]*>", xml) if re.search(pattern, n)]


try:
    adb("install", "-r", apk)
    adb("logcat", "-c", check=False)
    adb("shell", "monkey", "-p", PACKAGE, "-c", "android.intent.category.LAUNCHER", "1")
    wait_for("Tiếp tục với Google")
    shot("1-dang-nhap")

    for index, value in enumerate(["khong.ton.tai", "saimatkhau123"]):
        tap(nodes(screen(), r'class="android\.widget\.EditText"')[index])
        time.sleep(1)
        adb("shell", "input", "text", value)
        time.sleep(1)
    adb("shell", "input", "keyevent", "KEYCODE_ENTER")
    wait_for("Sai tên tài khoản hoặc mật khẩu", 45)
    shot("2-may-chu-tra-loi")
    print("OK: app mở được và nối được máy chủ đăng nhập")
finally:
    shot("cuoi-cung")
    (out / "logcat.txt").write_bytes(adb("logcat", "-d", check=False))
