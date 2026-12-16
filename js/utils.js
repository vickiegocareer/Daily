// 共用小工具

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export function esc(s = '') {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// 本地日期字串 YYYY-MM-DD（避免 toISOString 的時區偏移）
export function ymd(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
export const today = () => ymd(new Date());

export function parseYmd(s) {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}
export function addDays(s, n) {
  const d = parseYmd(s);
  d.setDate(d.getDate() + n);
  return ymd(d);
}
export function diffDays(a, b) { // b - a，以天計
  return Math.round((parseYmd(b) - parseYmd(a)) / 86400000);
}

const WEEK = ['日', '一', '二', '三', '四', '五', '六'];
export function prettyDate(s) {
  const d = parseYmd(s);
  return `${d.getMonth() + 1}月${d.getDate()}日（${WEEK[d.getDay()]}）`;
}
export function relDay(s) {
  const n = diffDays(today(), s);
  if (n === 0) return '今天';
  if (n === 1) return '明天';
  if (n === -1) return '昨天';
  if (n > 1 && n < 7) return `${n} 天後`;
  if (n < 0) return `逾期 ${-n} 天`;
  const d = parseYmd(s);
  return `${d.getMonth() + 1}/${d.getDate()}`;
}
export function hhmm(date) {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

export function toast(msg, ms = 2600) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.remove('show'), ms);
}

// 切換日期時的彈跳效果（尊重「減少動態效果」設定）
export function bounce(...els) {
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  for (const el of els) {
    if (!el) continue;
    el.classList.remove('bounce');
    void el.offsetWidth; // 重新觸發動畫
    el.classList.add('bounce');
    el.addEventListener('animationend', () => el.classList.remove('bounce'), { once: true });
  }
}

export function debounce(fn, ms) {
  let t;
  return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
}

// 通用表單對話框。fields: [{name,label,type,value,options,placeholder,hint,row}]
// 回傳 Promise<{action:'save'|'delete', values}|null>
export function openForm({ title, fields, html = '', okText = '儲存', canDelete = false, onRender }) {
  const dlg = $('#modal');
  $('#modalTitle').textContent = title;
  $('#modalOk').textContent = okText;
  $('#modalDelete').classList.toggle('hidden', !canDelete);

  const renderField = f => {
    const id = `f_${f.name}`;
    if (f.type === 'checkbox') {
      return `<label class="check-row"><input type="checkbox" id="${id}" name="${f.name}" ${f.value ? 'checked' : ''}/> ${esc(f.label)}</label>`;
    }
    let input;
    if (f.type === 'select') {
      input = `<select id="${id}" name="${f.name}">${f.options.map(o =>
        `<option value="${esc(o.value)}" ${String(o.value) === String(f.value) ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}</select>`;
    } else if (f.type === 'textarea') {
      input = `<textarea id="${id}" name="${f.name}" placeholder="${esc(f.placeholder || '')}">${esc(f.value ?? '')}</textarea>`;
    } else {
      input = `<input id="${id}" name="${f.name}" type="${f.type || 'text'}" value="${esc(f.value ?? '')}"
        placeholder="${esc(f.placeholder || '')}" ${f.required ? 'required' : ''} ${f.step ? `step="${f.step}"` : ''} ${f.min != null ? `min="${f.min}"` : ''} autocomplete="off"/>`;
    }
    return `<div class="field" data-field="${f.name}"><label for="${id}">${esc(f.label)}</label>${input}${f.hint ? `<span class="hint">${esc(f.hint)}</span>` : ''}</div>`;
  };

  // 支援以 row 分組並排
  let body = '';
  for (let i = 0; i < fields.length; i++) {
    const f = fields[i];
    if (f.row) {
      const group = [f];
      while (fields[i + 1] && fields[i + 1].row === f.row) group.push(fields[++i]);
      body += `<div class="field-row">${group.map(renderField).join('')}</div>`;
    } else body += renderField(f);
  }
  $('#modalBody').innerHTML = body + html;
  onRender?.($('#modalBody'));

  return new Promise(resolve => {
    const form = $('#modalForm');
    const collect = () => {
      const v = {};
      for (const f of fields) {
        const el = $(`#f_${f.name}`);
        if (!el) continue;
        v[f.name] = f.type === 'checkbox' ? el.checked : el.value;
      }
      return v;
    };
    const done = res => {
      form.onsubmit = null; $('#modalCancel').onclick = null; $('#modalDelete').onclick = null; dlg.onclose = null;
      if (dlg.open) dlg.close();
      resolve(res);
    };
    form.onsubmit = e => { e.preventDefault(); done({ action: 'save', values: collect() }); };
    $('#modalCancel').onclick = () => done(null);
    $('#modalDelete').onclick = () => { if (confirm('確定要刪除嗎？')) done({ action: 'delete', values: collect() }); };
    dlg.onclose = () => done(null);
    dlg.showModal();
    setTimeout(() => $('#modalBody input:not([type=checkbox]), #modalBody textarea')?.focus(), 50);
  });
}
