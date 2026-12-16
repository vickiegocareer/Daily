// App 進入點：分頁切換、登入、設定、雲端同步
import { $, $$, today, prettyDate, toast, debounce, openForm } from './utils.js?v=10';
import * as S from './store.js?v=10';
import * as G from './google.js?v=10';
import * as Cal from './calendar.js?v=10';
import * as Todos from './todos.js?v=10';
import * as Habits from './habits.js?v=10';
import { DEFAULT_MODEL } from './ai.js?v=10';
import { hydrateIllus } from './illus.js?v=10';

hydrateIllus();
const currentTheme = () => document.documentElement.getAttribute('data-theme') || 'ehon';

// ---------- 分頁（手機） ----------
function setTab(name) {
  $$('#tabbar button').forEach(b => b.classList.toggle('active', b.dataset.tab === name));
  $$('.panel').forEach(p => p.classList.toggle('active', p.dataset.panel === name));
  try { localStorage.setItem('daily.tab', name); } catch { /* ignore */ }
  if (name === 'habits') Habits.renderStats(); // 圖表在隱藏時無法量尺寸
}
$$('#tabbar button').forEach(b => b.onclick = () => { setTab(b.dataset.tab); window.scrollTo({ top: 0 }); });

// 有些手機瀏覽器的底部工具列會蓋在網頁上，量出被蓋住的高度，讓底部分頁往上避開
function fitBottomBar() {
  const vv = window.visualViewport;
  if (!vv || vv.scale > 1.01) return; // 使用者放大畫面時不調整
  if (isTyping()) return;               // 鍵盤打開時不調整
  const hidden = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
  document.documentElement.style.setProperty('--vv-bottom', `${Math.min(hidden, 120)}px`);
}
// 打字時（鍵盤出現）先把底部分頁藏起來，像一般 App 一樣
const isTyping = () => document.activeElement?.matches?.('input:not([type=checkbox]):not([type=file]), textarea, select');
document.addEventListener('focusin', () => document.body.classList.toggle('typing', !!isTyping()));
document.addEventListener('focusout', () => setTimeout(() => {
  document.body.classList.toggle('typing', !!isTyping());
  fitBottomBar();
}, 100));
window.visualViewport?.addEventListener('resize', fitBottomBar);
window.visualViewport?.addEventListener('scroll', fitBottomBar);
window.addEventListener('orientationchange', () => setTimeout(fitBottomBar, 300));
fitBottomBar();
setTab(localStorage.getItem('daily.tab') || 'calendar');

$('#todayLabel').textContent = prettyDate(today());

// ---------- 同步 ----------
const pill = $('#syncStatus');
function setSync(state, text) { pill.className = `sync-pill ${state}`; pill.textContent = text; }
let syncing = false;

async function pull() {
  if (!G.isSignedIn() || syncing) return;
  syncing = true; setSync('busy', '同步中…');
  try {
    const remote = await G.downloadData();
    S.mergeRemote(remote);
    await G.uploadData(S.exportJson());
    setSync('ok', '已同步');
  } catch (e) {
    setSync('err', '同步失敗'); console.error(e);
  } finally { syncing = false; }
}
const push = debounce(async () => {
  if (!G.isSignedIn()) return;
  setSync('busy', '同步中…');
  try { await G.uploadData(S.exportJson()); setSync('ok', '已同步'); }
  catch (e) { setSync('err', '同步失敗'); console.error(e); }
}, 1500);

S.onChange(source => {
  Todos.render();
  Habits.render();
  if (source === 'local') push();
});

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    $('#todayLabel').textContent = prettyDate(today());
    pull(); Cal.refresh();
  }
});

// ---------- 登入 ----------
function updateAuthUi(signedIn) {
  $('#authBtn').textContent = signedIn ? '已登入 ✓' : '登入 Google';
  $('#authBtn').classList.toggle('btn-primary', !signedIn);
  $('#authBtn').classList.toggle('btn-ghost', signedIn);
  if (!signedIn) setSync('', '本機');
}
async function doSignIn() {
  try { await G.signIn(); toast('已連接 Google'); pull(); }
  catch (e) { toast(e.message, 4000); }
}
G.onAuth(updateAuthUi);
$('#authBtn').onclick = () => (G.isSignedIn() ? openSettings() : doSignIn());
document.addEventListener('app:signin', doSignIn);
document.addEventListener('app:settings', () => openSettings());

// ---------- 設定 ----------
$('#settingsBtn').onclick = () => openSettings();
async function openSettings() {
  const st = S.getSettings();
  const res = await openForm({
    title: '設定',
    fields: [
      { name: 'theme', label: '畫面風格', type: 'select', value: currentTheme(),
        options: [{ value: 'ehon', label: '🎨 繪本（可愛手繪）' }, { value: 'classic', label: '◐ 經典（簡潔）' }] },
      { name: 'anthropicKey', label: 'Claude API Key（AI 排序用，可留空）', type: 'password', value: st.anthropicKey || '',
        placeholder: 'sk-ant-…', hint: '只存在這台裝置的瀏覽器裡，不會同步。留空則用本地規則排序。' },
      { name: 'aiModel', label: 'AI 模型', value: st.aiModel || DEFAULT_MODEL },
    ],
    html: `<div class="settings-section">
        <h4>Google 帳號</h4>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          ${G.isSignedIn()
            ? '<button type="button" class="btn btn-ghost btn-sm" id="sSync">立即同步</button><button type="button" class="btn btn-danger btn-sm" id="sOut">登出</button>'
            : '<button type="button" class="btn btn-primary btn-sm" id="sIn">登入 Google</button>'}
        </div>
      </div>
      <div class="settings-section">
        <h4>備份</h4>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px">
          <button type="button" class="btn btn-ghost btn-sm" id="sExport">匯出 JSON</button>
          <label class="btn btn-ghost btn-sm">匯入 JSON<input type="file" id="sImport" accept="application/json" hidden></label>
        </div>
      </div>`,
    onRender: root => {
      root.querySelector('#sOut')?.addEventListener('click', () => { G.signOut(); $('#modal').close(); toast('已登出'); });
      root.querySelector('#sSync')?.addEventListener('click', () => { pull(); toast('同步中…'); });
      root.querySelector('#sIn')?.addEventListener('click', () => { $('#modal').close(); doSignIn(); });
      root.querySelector('#sExport').addEventListener('click', () => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([S.exportJson()], { type: 'application/json' }));
        a.download = `daily-backup-${today()}.json`; a.click();
      });
      root.querySelector('#sImport').addEventListener('change', async e => {
        const f = e.target.files[0]; if (!f) return;
        try { S.importJson(await f.text()); toast('已匯入並合併'); } catch { toast('檔案格式錯誤'); }
      });
    },
  });
  if (!res) return;
  const v = res.values;
  S.saveSettings({ anthropicKey: v.anthropicKey.trim(), aiModel: v.aiModel.trim() || DEFAULT_MODEL });
  if (v.theme !== currentTheme()) {
    try { localStorage.setItem('daily.theme', v.theme); } catch { /* ignore */ }
    location.reload(); // 重新載入以套用字型、圖表配色
    return;
  }
  toast('設定已儲存');
  Cal.refresh();
}

// ---------- 啟動 ----------
// 每個區塊各自啟動，其中一個出錯也不會拖垮其他區塊
const safely = (name, fn) => { try { const r = fn(); r?.catch?.(e => console.error(name, e)); } catch (e) { console.error(name, e); } };
safely('calendar', () => Cal.init());
safely('todos', () => { Todos.init(); Todos.render(); });
safely('habits', () => { Habits.init(); Habits.render(); });
safely('auth', () => updateAuthUi(G.isSignedIn()));
safely('calendar', () => Cal.refresh());
safely('sync', () => pull());

// 跨過午夜時自動更新「今天」
let lastDay = today();
setInterval(() => {
  if (today() !== lastDay) { lastDay = today(); $('#todayLabel').textContent = prettyDate(lastDay); Todos.render(); Habits.render(); Cal.refresh(); }
}, 60_000);

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
