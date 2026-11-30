(function () {
  'use strict';
  // Клик по строке таблицы открывает запись
  document.querySelectorAll('tr[data-href]').forEach((tr) => {
    tr.addEventListener('click', (e) => {
      if (e.target.closest('a, button, input, select, textarea, label')) return;
      window.location.href = tr.dataset.href;
    });
  });
  // Список заказов: отметить несколько и удалить
  document.querySelectorAll('form[data-bulk]').forEach((form) => {
    const items = [...form.querySelectorAll('[data-bulk-item]')];
    const all = form.querySelector('[data-bulk-all]');
    const bar = form.querySelector('[data-bulk-bar]');
    const count = form.querySelector('[data-bulk-count]');
    const sync = () => {
      const n = items.filter((i) => i.checked).length;
      bar.hidden = n === 0;
      count.textContent = `Отмечено: ${n}`;
      if (all) { all.checked = n > 0 && n === items.length; all.indeterminate = n > 0 && n < items.length; }
    };
    items.forEach((i) => i.addEventListener('change', sync));
    if (all) all.addEventListener('change', () => { items.forEach((i) => { i.checked = all.checked; }); sync(); });
    sync();
  });
  // Проверка ссылки в карточке магазина
  const box = document.querySelector('[data-parse-test]');
  if (box) {
    const input = box.querySelector('[data-parse-test-url]');
    const btn = box.querySelector('[data-parse-test-run]');
    const out = box.querySelector('[data-parse-test-out]');
    const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const run = async () => {
      if (!input.value.trim()) { input.focus(); return; }
      btn.disabled = true;
      out.innerHTML = '<span class="muted">Открываем страницу… это может занять до 30 секунд.</span>';
      try {
        const r = await fetch('/admin/parse-test?url=' + encodeURIComponent(input.value.trim()), { headers: { Accept: 'application/json' } }).then((x) => x.json());
        const steps = (r.trace || []).map((t) => `<li>${t.ok ? '✓' : '✗'} ${esc(t.step)}${t.ms ? ` (${(t.ms / 1000).toFixed(1)} с)` : ''}${t.note ? ' — ' + esc(t.note) : ''}</li>`).join('');
        out.innerHTML = (r.ok
          ? `<p style="margin:0 0 6px"><b>Цена: ${esc(r.priceEur)} €</b>${r.oldPriceEur ? ` <s class="muted">${esc(r.oldPriceEur)} €</s>` : ''} · ${esc(r.method)}</p>
             <p style="margin:0 0 6px">${esc(r.title)}</p>
             ${r.sizes.length ? `<p style="margin:0 0 6px">Размеры: ${r.sizes.map((x) => esc(x.name) + (x.available === false ? ' (нет)' : '')).join(', ')}</p>` : ''}
             ${r.image ? `<p style="margin:0 0 6px;word-break:break-all">Фото: ${esc(r.image)}</p>` : ''}`
          : `<p style="margin:0 0 6px"><b>Цену взять не получилось:</b> ${esc(r.reason)}</p>`)
          + `<ul style="margin:6px 0 0;padding-left:18px">${steps}</ul>`
          + (r.browser && !r.browser.available ? `<p class="muted" style="margin:6px 0 0">Браузер: ${esc(r.browser.reason)}</p>` : '');
      } catch (e) {
        out.textContent = 'Не получилось проверить. Обновите страницу и попробуйте ещё раз.';
      }
      btn.disabled = false;
    };
    btn.addEventListener('click', run);
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); run(); } });
  }

  // Плитка бренда: живое превью, выбор цвета синхронизирован с полем #RRGGBB
  const tileEditor = document.querySelector('[data-tile-editor]');
  if (tileEditor) {
    const preview = tileEditor.querySelector('[data-tile-preview]');
    const previewText = tileEditor.querySelector('[data-tile-preview-text]');
    const textInput = tileEditor.querySelector('[data-tile-text]');
    const fontSelect = tileEditor.querySelector('[data-tile-font]');
    const nameInput = document.querySelector('input[name="name"]');
    const HEX = /^#[0-9a-f]{6}$/i;
    const upd = () => {
      ['tile_bg', 'tile_fg'].forEach((key) => {
        const v = tileEditor.querySelector('[data-color-text="' + key + '"]').value.trim();
        preview.style.setProperty(key === 'tile_bg' ? '--tile-bg' : '--tile-fg', HEX.test(v) ? v : '');
      });
      preview.dataset.font = fontSelect.value;
      previewText.textContent = textInput.value.trim() || (nameInput && nameInput.value.trim()) || 'Название';
      document.dispatchEvent(new Event('bs:fit'));
    };
    tileEditor.querySelectorAll('[data-color-pick]').forEach((pick) => {
      const text = tileEditor.querySelector('[data-color-text="' + pick.dataset.colorPick + '"]');
      pick.addEventListener('input', () => { text.value = pick.value.toUpperCase(); upd(); });
      text.addEventListener('input', () => { if (HEX.test(text.value.trim())) pick.value = text.value.trim(); upd(); });
    });
    [textInput, fontSelect, nameInput].forEach((el) => el && el.addEventListener('input', upd));
  }
})();
