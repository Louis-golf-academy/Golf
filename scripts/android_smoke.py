"""Cài APK lên máy Android ảo, mở app, thử đăng nhập sai và thử đường về app sau khi đăng nhập Google.

Dùng: python3 scripts/android_smoke.py app-release.apk thu-muc-ket-qua
"""
import re
import subprocess
import sys
import time
from pathlib import Path

PACKAGE = "com.louisgolf.foundations"
GOOGLE = "Tiếp tục với Google|Continue with Google"
CRASH = "App vừa gặp lỗi|Something went wrong. Your saved"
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
    """text là mẫu tìm kiếm: máy đặt tiếng Anh thì app tự hiện tiếng Anh"""
    end = time.time() + seconds
    xml = ""
    while time.time() < end:
        xml = screen()
        if re.search(text, xml):
            return xml
        time.sleep(2)
    seen = re.findall(r'(?:text|content-desc)="([^"]+)"', xml)
    raise SystemExit(f"Không thấy trên màn hình: {text}. Đang hiện: {seen}")


def tap(node):
    x1, y1, x2, y2 = map(int, re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', node).groups())
    adb("shell", "input", "tap", str((x1 + x2) // 2), str((y1 + y2) // 2))


def nodes(xml, pattern):
    return [n for n in re.findall(r"<node [^>]*>", xml) if re.search(pattern, n)]


try:
    # Máy ảo chậm hay hiện hộp "Pixel Launcher isn't responding" che mất app. Lỗi của chính app vẫn bị bắt ở cuối
    adb("shell", "settings", "put", "global", "hide_error_dialogs", "1")
    adb("install", "-r", apk)
    adb("logcat", "-c", check=False)
    # Mở 3 lần từ đầu để bắt lỗi lúc khởi động
    for _ in range(3):
        adb("shell", "am", "force-stop", PACKAGE)
        print(adb("shell", "am", "start", "-W", "-n", f"{PACKAGE}/.MainActivity").decode(), flush=True)
        wait_for(GOOGLE)
    shot("1-dang-nhap")

    # Mở trang khác rồi quay lại, và đổi ngôn ngữ: bấm một dòng là đổi ngay. Lỗi chỉ có trên Android hay nằm ở bước chuyển trang
    for index, (label, button) in enumerate([("Việt Nam — Tiếng Việt", "Tiếp tục với Google"), ("Hoa Kỳ — English", "Continue with Google"), ("Việt Nam — English", "Continue with Google"), ("Việt Nam — Tiếng Việt", "Tiếp tục với Google")]):
        tap(nodes(wait_for(GOOGLE), 'content-desc="(Quốc gia và ngôn ngữ|Country and language)')[0])
        xml = wait_for(f"{label}|{CRASH}", 30)
        shot(f"1-trang-ngon-ngu-{index}")
        if re.search(CRASH, xml):
            raise SystemExit("Mở trang ngôn ngữ thì app báo lỗi")
        tap(nodes(xml, f'(text|content-desc)="{label}"')[0])
        time.sleep(3)
        adb("shell", "input", "keyevent", "KEYCODE_BACK")
        xml = wait_for(f"{button}|{CRASH}", 30)
        if re.search(CRASH, xml):
            raise SystemExit("Quay lại từ trang ngôn ngữ thì app báo lỗi")
        print("Đã đổi sang", label, flush=True)
    shot("1-quay-lai")

    # Link video được chia sẻ mở được khi chưa đăng nhập, rồi quay về trang đăng nhập
    adb("shell", "am", "start", "-a", "android.intent.action.VIEW", "-d", "golflouis://watch/Wf0Yx5T49Zo", PACKAGE)
    xml = wait_for(f"Mở trên YouTube|{CRASH}", 45)
    shot("1-video-chia-se")
    if re.search(CRASH, xml):
        raise SystemExit("Mở video được chia sẻ thì app báo lỗi")
    adb("shell", "am", "force-stop", PACKAGE)
    adb("shell", "am", "start", "-W", "-n", f"{PACKAGE}/.MainActivity")
    wait_for(GOOGLE)

    for index, value in enumerate(["khong.ton.tai", "saimatkhau123"]):
        tap(nodes(screen(), r'class="android\.widget\.EditText"')[index])
        time.sleep(1)
        adb("shell", "input", "text", value)
        time.sleep(1)
    adb("shell", "input", "keyevent", "KEYCODE_ENTER")
    wait_for("Sai tên tài khoản hoặc mật khẩu", 45)
    shot("2-may-chu-tra-loi")

    # Đăng nhập Google: mở trình duyệt rồi giả lập đường về app với mã sai. App phải nhận mã và báo lỗi
    tap(nodes(wait_for(GOOGLE), GOOGLE)[0])
    end = time.time() + 40
    while PACKAGE in screen() and time.time() < end:
        time.sleep(2)
    shot("3-trinh-duyet-google")
    adb("shell", "am", "start", "-a", "android.intent.action.VIEW", "-d", "golflouis://sign-in?code=ma-thu", PACKAGE)
    wait_for("Có lỗi xảy ra", 45)
    shot("4-google-quay-ve-app")
    print("OK: app mở được, nối được máy chủ và nhận được đường về từ Google")
finally:
    shot("cuoi-cung")
    log = adb("logcat", "-d", check=False)
    (out / "logcat.txt").write_bytes(log)
    crashes = [line for line in log.decode("utf-8", "replace").splitlines() if re.search(r"FATAL|ANR in|E AndroidRuntime|has died", line)]
    print("Dòng lỗi trong logcat:", *crashes[-30:], sep="\n")

broken = [line for line in crashes if f"ANR in {PACKAGE}" in line or f"Process: {PACKAGE}" in line]
if broken:
    raise SystemExit(f"App bị treo hoặc văng: {broken}")
