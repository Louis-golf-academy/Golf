// Chèn thẳng vào index.html (scripts/pages-routes.mjs), nên phải chạy được trước và không cần file nào khác.
// Máy còn giữ bản cũ mà file của bản cũ đã bị thay thì app trắng màn hình. Gặp vậy thì tự tải bản mới, một lần;
// không được nữa thì hiện nút Tải lại thay cho màn hình trắng.
(function () {
  const KEY = 'golf-louis/reloaded-at';
  const WAIT_MS = 60000;
  let busy = false;

  function reloadedRecently() {
    try {
      const last = Number(sessionStorage.getItem(KEY));
      if (last && Date.now() - last < WAIT_MS) return true;
      sessionStorage.setItem(KEY, String(Date.now()));
      return false;
    } catch {
      // Không ghi nhớ được thì không tự tải lại, để khỏi lặp mãi
      return true;
    }
  }

  // Lấy index.html mới trước, vì trình duyệt được phép dùng lại bản cũ trong 10 phút
  function reload() {
    return fetch(location.href, { cache: 'reload' }).then(function () {
      location.reload();
    });
  }

  function showButton() {
    if (document.getElementById('reload-box')) return;
    const box = document.createElement('div');
    box.id = 'reload-box';
    box.setAttribute('role', 'alert');
    box.style.cssText =
      'position:fixed;inset:0;z-index:9999;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;padding:24px;text-align:center;background:#0E4D2F;color:#fff;font:16px/1.5 -apple-system,system-ui,sans-serif';
    const text = document.createElement('div');
    text.textContent = 'Chưa tải được ứng dụng. Kiểm tra mạng rồi thử lại.';
    const button = document.createElement('button');
    button.textContent = 'Tải lại';
    button.style.cssText = 'border:0;border-radius:12px;padding:12px 28px;font:inherit;font-weight:700;background:#fff;color:#0E4D2F';
    button.addEventListener('click', function () {
      reload().catch(function () {});
    });
    box.appendChild(text);
    box.appendChild(button);
    document.body.appendChild(box);
  }

  function fail() {
    if (document.body) showButton();
    else document.addEventListener('DOMContentLoaded', showButton);
  }

  // Lỗi tải file không nổi bọt lên window, phải bắt ở pha capture
  window.addEventListener(
    'error',
    function (event) {
      const el = event.target;
      if (busy || !el || el.tagName !== 'SCRIPT' || el.src.indexOf('/_expo/') < 0) return;
      busy = true;
      if (reloadedRecently()) fail();
      else reload().catch(fail);
    },
    true,
  );
})();
