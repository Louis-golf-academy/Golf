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
CARD = 'content-desc="(Xem video|Watch video|Watch)[^"]*"'
try:
    adb("shell", "settings", "put", "global", "hide_error_dialogs", "1")
    print(adb("install", "-r", apk).decode()); adb("logcat", "-c")
    adb("shell", "am", "start", "-W", "-n", f"{P}/.MainActivity"); time.sleep(12); shot("0-mo-app")
    bad = []
    for i, link in enumerate(["golflouis://news", "golflouis://lesson/1", "golflouis://videos"]):
        try:
            adb("logcat", "-c")
            adb("shell", "am", "start", "-W", "-a", "android.intent.action.VIEW", "-d", link, P); time.sleep(6); shot(f"{i}-1-truoc")
            tap(find(CARD, scroll=True)); time.sleep(3); shot(f"{i}-2a"); time.sleep(12); shot(f"{i}-2b")
            t = " ".join(top()); print("==", link, "đang mở:", t); x = screen()
            if P not in t or "CustomTab" in t or "WebView" not in x: raise Exception("Video không nằm trong app")
            adb("shell", "input", "keyevent", "KEYCODE_BACK"); time.sleep(3); find(CARD); print("OK", link)
        except (Exception, SystemExit) as e:
            bad.append(link); print("HỎNG", link, e)
            l = adb("logcat", "-d").decode("utf-8", "replace").splitlines()
            k = [n for n, v in enumerate(l) if re.search(r"Fatal signal|FATAL|has died|chromium|RenderProcess|AndroidRuntime|F DEBUG|WebView|ReactNative", v)]
            print("\n".join("LOG " + l[n][:260] for n in k[:110]))
    if bad: raise SystemExit(f"Hỏng: {bad}")
finally:
    log = adb("logcat", "-d").decode("utf-8", "replace"); (out / "logcat.txt").write_text(log)
    print("\n".join(l for l in log.splitlines() if re.search(r"FATAL|E AndroidRuntime", l))[-3000:])
