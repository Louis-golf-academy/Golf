"""Tạm thời: bản không cần đăng nhập, mở bài học, bấm video, xem video có nằm trong app không."""
import re, subprocess, sys, time
from pathlib import Path
P = "com.louisgolf.foundations"
apk, out = sys.argv[1], Path(sys.argv[2]); out.mkdir(exist_ok=True)
def adb(*a): return subprocess.run(["adb", *a], capture_output=True).stdout
def screen():
    adb("shell", "uiautomator", "dump", "/sdcard/ui.xml"); return adb("shell", "cat", "/sdcard/ui.xml").decode("utf-8", "replace")
def shot(n): (out / f"{n}.png").write_bytes(adb("exec-out", "screencap", "-p"))
def top(): return re.findall(r"(?:mResumedActivity|topResumedActivity).*", adb("shell", "dumpsys", "activity", "activities").decode())
def find(pat, s=60, scroll=False):
    end = time.time() + s
    while time.time() < end:
        x = screen()
        if re.search("App vừa gặp lỗi|Something went wrong. Your", x): shot("loi"); raise SystemExit("APP LỖI")
        m = [n for n in re.findall(r"<node [^>]*>", x) if re.search(pat, n)]
        if m: return m[0]
        if scroll: adb("shell", "input", "swipe", "540", "1700", "540", "900", "300")
        time.sleep(2)
    shot("khong-thay"); raise SystemExit(f"Không thấy {pat}: {re.findall(r'(?:text|content-desc)=.([^\"]+)\"', x)}")
def tap(n):
    a, b, c, d = map(int, re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', n).groups()); adb("shell", "input", "tap", str((a + c) // 2), str((b + d) // 2))
def card():
    for _ in range(25):
        x = screen()
        for n in re.findall(r"<node [^>]*>", x):
            if re.search(CARD, n):
                a, b, c, d = map(int, re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', n).groups())
                if d - b > 150 and 350 < (b + d) // 2 < 1900: return n
        adb("shell", "input", "swipe", "540", "1500", "540", "1000", "400"); time.sleep(1)
    raise Exception("không thấy thẻ video")
CARD = 'content-desc="(Xem video|Watch video|Watch)[^"]*"'
try:
    adb("shell", "settings", "put", "global", "hide_error_dialogs", "1")
    print(adb("install", "-r", apk).decode()); adb("logcat", "-c")
    link = "golflouis://" + sys.argv[3]; bad = 0
    for i in range(4):
        adb("shell", "pm", "clear", P); adb("logcat", "-b", "all", "-c")
        adb("shell", "am", "start", "-W", "-n", f"{P}/.MainActivity"); time.sleep(12)
        adb("shell", "am", "start", "-W", "-a", "android.intent.action.VIEW", "-d", link, P); time.sleep(5)
        tap(card()); time.sleep(3); find("Mở trên YouTube|Open in YouTube"); time.sleep(20); shot(f"{i}-xem")
        t = " ".join(top()); x = screen(); ok = P in t and "WebView" in x
        adb("shell", "input", "keyevent", "KEYCODE_BACK"); time.sleep(3); back = bool(re.search(CARD, screen())); print("==", link, i, "TRONG APP" if ok else "HỎNG", "quay lại đúng" if back else "QUAY LẠI SAI", t[:90])
        if not (ok and back):
            bad += 1
            l = adb("logcat", "-d", "-b", "main,system,crash").decode("utf-8", "replace").splitlines()
            print("\n".join("LOG " + v[:240] for v in l if re.search(r"Fatal signal|FATAL|has died|lowmemory|Killing|Force finish|RenderProcess| F DEBUG| E ReactNative|am_crash|chromium.*(ERROR|FATAL)|Process .*exited", v))[-9000:])
    if bad: raise SystemExit(f"Hỏng {bad}/4")
finally:
    log = adb("logcat", "-d").decode("utf-8", "replace"); (out / "logcat.txt").write_text(log)
    print("\n".join(l for l in log.splitlines() if re.search(r"FATAL|E AndroidRuntime", l))[-3000:])
