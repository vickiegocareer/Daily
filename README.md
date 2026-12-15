# Daily 每日整合

把 **Google 日曆**、**每日待辦**、**習慣追蹤** 放在同一個網頁。電腦是三欄並排，手機用底部分頁切換，也可以「加到主畫面」當 App 用。

| 功能 | 說明 |
|---|---|
| 📅 行事曆 | 看任一天的行程（會顯示你在 Google 日曆勾選的所有日曆），可新增、修改、刪除，**直接寫回 Google** |
| ✅ 待辦 | 新增 / 編輯 / 刪除、截止日、優先級、勾選後劃掉；可拖曳排序；**✨ AI 排序**依重要性 × 急迫性（艾森豪矩陣）排列並寫出理由 |
| 🌱 習慣 | 打勾型（11 點前睡覺）或數值型（喝水 8 杯、閱讀 20 分鐘）；可補登過去日期；連續天數 🔥、全勤天數、7/30/90 天統計圖、每個習慣的 12 週熱力圖與完成率 |
| ☁️ 同步 | 登入 Google 後，待辦與習慣會存到你 Google Drive 裡**只有這個 App 看得到的隱藏資料夾**（appDataFolder），電腦和手機自動同步。沒登入也能用，資料存在瀏覽器裡 |

---

## 1. 在電腦上先跑起來

```bash
cd ~/Desktop/Daily
```

```bash
python3 -m http.server 8000
```

打開 <http://localhost:8000>。待辦和習慣現在就能用了；行事曆要先做第 2 步。

## 2. 建立 Google OAuth Client ID（一次就好，約 10 分鐘）

1. 到 [Google Cloud Console](https://console.cloud.google.com/) → 左上角建立新專案（名稱例如 `daily`）。
2. **APIs & Services → Library**，搜尋並啟用：
   - **Google Calendar API**
   - **Google Drive API**
3. **APIs & Services → OAuth consent screen**（或「Google Auth Platform」）
   - User type 選 **External**，App 名稱填 `Daily`，填你的 email。
   - Scopes 可以不填（網頁登入時會請求）。
   - **Test users** 加入你自己的 Gmail。保持在「Testing」狀態即可，只給自己用不需要送審。
4. **APIs & Services → Credentials → Create credentials → OAuth client ID**
   - Application type：**Web application**
   - **Authorized JavaScript origins** 加入：
     - `http://localhost:8000`
     - 之後部署的網址，例如 `https://你的帳號.github.io`（見第 4 步）
   - 不需要填 Redirect URI。
5. 複製產生的 **Client ID**（`xxxx.apps.googleusercontent.com`）。
6. 回到網頁 → 右上角 ⚙ 設定 → 貼上 Client ID → 儲存 → 按「登入 Google」。
   第一次會看到「Google 尚未驗證這個應用程式」，點 **繼續** 即可（因為是你自己的 App）。

> 登入有效期約 1 小時，過期後按右上角「登入 Google」重新連接即可，資料不會遺失。

## 3. （選用）開啟 AI 排序

沒有設定時，「✨ AI 排序」會用本地規則（截止日 + 優先級）排序。想讓 Claude 判斷重要性：

1. 到 [Claude Console](https://platform.claude.com/) 建立 API Key。
2. ⚙ 設定 → 「Claude API Key」貼上。

- Key **只存在該裝置的瀏覽器**，不會同步到雲端，手機要另外貼一次。
- 預設模型 `claude-opus-5-5`；每次排序只送出未完成待辦的標題、備註、截止日、優先級，費用約幾分錢台幣。
- 因為 Key 存在瀏覽器裡，請只在自己的裝置使用，並建議在 Console 為這把 Key 設定每月花費上限。

## 4. 讓手機也能用：部署成網址

Google 登入需要 https 網址（localhost 除外），最簡單是 **GitHub Pages**（免費）：

1. 在 GitHub 建一個 repo（例如 `daily`），把整個資料夾的檔案上傳。
2. repo → Settings → Pages → Source 選 `main` branch、根目錄 → Save。
3. 幾分鐘後會得到 `https://你的帳號.github.io/daily/`。
4. 回到 Google Cloud Credentials，在 **Authorized JavaScript origins** 加上 `https://你的帳號.github.io`（不含 `/daily`）。
5. 手機打開網址 → 設定貼 Client ID → 登入 Google。
   - iPhone：Safari 分享 → 加入主畫面；Android：Chrome 選單 → 加到主畫面。

也可以用 Netlify Drop（把資料夾拖到 <https://app.netlify.com/drop>）或 Vercel，記得同樣把網址加進 Authorized JavaScript origins。

## 檔案結構

```
index.html          版面
css/style.css       樣式（含手機版、深色模式）
js/app.js           進入點：分頁、登入、設定、同步
js/google.js        Google 登入、Calendar / Drive API
js/calendar.js      行事曆
js/todos.js         待辦事項
js/ai.js            AI 排序（Claude API）與本地規則
js/habits.js        習慣追蹤與統計
js/store.js         資料儲存與多裝置合併
sw.js / manifest    加到主畫面、離線開啟
```

## 備份

⚙ 設定 → 匯出 JSON / 匯入 JSON。匯入是「合併」，不會覆蓋掉現有資料。
