# 開發、資料與部署

[回專案介紹](../README.md) · [更新紀錄](../CHANGELOG.md)

## 本機環境

`package.json` 要求 Node.js 22 以上，目前 Actions 使用 Node.js 24，建議開發時保持一致。

```bash
npm ci
npm run dev
```

Vite 會輸出本機網址，請以終端機實際顯示的位址開啟。專案已包含公開行情檔，本機啟動不需匯入他人的私人帳本。

| 指令 | 用途 |
| --- | --- |
| `npm test` | 單元與整合測試，不包含瀏覽器測試。 |
| `npx playwright install --with-deps chromium` | 安裝瀏覽器測試所需環境。 |
| `npx playwright test` | 執行瀏覽器測試；設定見 `playwright.config.js`。 |
| `npm run build` | 產生 `dist/` 正式網站。 |
| `npm run preview` | 預覽正式建置。 |
| `node scripts/data/check-size.mjs --site dist` | 檢查網站資料大小。 |
| `npm run data:update` | 呼叫公開資料介面並更新 `public/data/`。 |
| `npm run data:probe` | 執行候選公開資料來源探測；探測結果不等於各端點都已接入正式更新。 |

本機測試依環境需要可使用 `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` 指定 Chromium 執行檔；不要將自己的機器路徑寫死進共用設定。

## 原始碼結構

| 路徑 | 責任 |
| --- | --- |
| `src/main.js` | 頁面狀態、表單與使用者操作。 |
| `src/ui/` | 頁面、圖表、持倉合併及總覽呈現。 |
| `src/storage/` | 帳本、IndexedDB、JSON 備份與修復。 |
| `src/ledger/` | 交易、配對、費稅、分錄及交割。 |
| `src/credit/` | 融資本金與利息。 |
| `src/performance/` | 估值、扣費淨值、交易損益、策略單與曝險彙整。 |
| `src/market/` | 行情載入、日期狀態、歷史價格鎖定及手動暫估。 |
| `src/sectors/` | 產業與題材分類。 |
| `scripts/data/` | 公開資料更新、正規化、來源及大小檢查。 |
| `public/data/` | 正式更新的公開行情與 metadata。 |
| `tests/` | `unit/`、`integration/`、`e2e/` 等測試資料夾。 |
| `.github/workflows/` | 測試、行情更新與 Pages 部署。 |

根目錄的 `data/`、`assets/` 等含有早期上傳的靜態檔；不要用它們的最後更新日期判定目前公開行情是否更新。現行 Vite 建置使用 `public/` 與 `src/`，Actions 的資料提交範圍為 `public/data/`。這次文件整理未刪除這些程式／資料檔。

## 行情更新與部署

流程：**公開資料更新 → 測試 → 提交 `public/data` → 啟動 Pages 建置及部署**。

- `Refresh public market data`：由排程或手動啟動，成功後再呼叫 Pages workflow。
- `Deploy GitHub Pages`：推送到 main 或手動觸發。建置與上傳在 `build` job，部署在相依的 `deploy` job；目前有間隔重試。
- `Tests and build`：推送及 Pull Request 執行檢查，包括瀏覽器測試。

排程以 `.github/workflows/update-data.yml` 為準，目前 UTC cron 對應台灣時間 15:17、16:17、21:17。排程可能排隊，資料來源也可能尚未發布，這不是網站保證更新完成的時間。

正式價格更新使用證交所歷史行情與櫃買最新快照／歷史介面；公司、事件、指數與行事曆資料亦由更新程式整理。具體 URL、資料轉換與來源狀態請查看 `scripts/data/update.mjs`、`data-core.mjs` 及產生的 `public/data/manifest.json`。來源記錄另見 `scripts/data/source-policy.json`。

### 排錯順序

1. 開最新執行紀錄，確認時間與 main 分支，不要反覆查看同一筆舊摘要。
2. 看 Refresh 的資料更新步驟與摘要，再檢查 manifest 的上市／上櫃日期、`coverage` 和 `warnings`。
3. 等後續 Pages 執行完成；資料更新成功不等於網站已部署成功。
4. 查看網站底部行情日期及畫面估值日期，再核對持股價格日期。

| 現象 | 檢查位置 |
| --- | --- |
| 上市／上櫃日期不同 | 資料源是否延遲、下載是否失敗及 coverage/warnings。 |
| 摘要一直出現 10/28 `terminated` | 舊版測試曾污染正式摘要；確認目前程式已隔離測試輸出，並查看新執行紀錄。 |
| `No artifacts named github-pages` | 查看是否已上傳成功，再看獨立 deploy job 的重試結果。重跑部署不會修正下載端資料。 |
| GitHub 有新資料、網站還是舊版 | 檢查後續 Pages 部署是否成功。 |
| 網站行情日期新，損益仍不符預期 | 核對估值日、手動價格、原始批次、費用與歷史行情修訂提示。 |

## 文件維護方式

- `README.md`：專案介紹及導覽，不逐次堆疊修補紀錄。
- `CHANGELOG.md`：新版本新增一段簡短摘要，說明使用者會看到的差異。
- `docs/USER_GUIDE.md`：更新目前的操作方式。
- `docs/CALCULATIONS.md`：計算口徑改變時同步修訂。
- `docs/updates/`：封存舊版交付說明；不要當作現行安裝指南。

README 不固定寫測試總數或「全部環境都已驗證」，避免文件隨測試增加而失準。以實際執行輸出及 Actions 狀態核對。

## 提交範圍

原始碼、文件與必要的公開資料可以提交；`node_modules/`、本機 `dist/`、測試暫存與私人帳本 JSON 不應隨手上傳。部署 workflow 自行建置 `dist/`。修改介紹文件不需要重新匯入帳本。
