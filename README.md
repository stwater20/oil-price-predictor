# ⛽ 台灣油價預測｜下週中油汽柴油漲跌試算

查詢[下週油價預測與中油公告](https://oil-price.sectools.tw/)、比較中油和台塑牌價，並依加油量或預算試算。地圖可找附近提供洗車、咖啡、自助加油的站點。

[歷史油價查詢](https://oil-price.sectools.tw/history/) · [預測準確度](https://oil-price.sectools.tw/accuracy/) · [7D3B 計算範例與限制](https://oil-price.sectools.tw/method/)

---

## ✨ 功能特色

- 中油週末公告與下週 95 無鉛預測分開呈現。確認生效日期與四種牌價後，首頁優先顯示公告，原始預測留在紀錄中。
- 首頁切換油品時，加油站招牌、試算及找站條件會一起更新。中油及台塑的 92、95 系列、98 與柴油可按公升或金額試算。繞路試算以額外來回里程、油耗和每公升差價估計實際省下的油錢，不計時間與其他成本。
- 首頁輸入地區、路名、站名或品牌，可複選營業中、24 小時、自助、洗車與咖啡。先看三個站點、收藏或導航，需要時才展開全部結果或地圖。按下定位才會請求裝置位置。
- 汽車與機車各有獨立試算偏好與加油紀錄，僅存於目前瀏覽器，可匯出 CSV。實測油耗採加滿法，計入兩次加滿之間的每筆加油。
- [能源署歷史參考牌價](https://www2.moeaea.gov.tw/oil111/Gasoline/RetailPrice)自 2002 年 6 月起，按實際調價日繪圖，支援查詢日期與匯出兩家資料。
- [視覺素材與製作紀錄](ARTWORK.md)包含油滴公路標誌、隨油品與牌價變動的加油站招牌和海岸插畫。油價提醒支援日夜動畫與減少動態效果，分享圖可切換兩種風格。加入主畫面後，在支援捷徑的裝置可直接開啟地圖、優惠或加油紀錄。
- **近月國際原油**：杜拜、北海布蘭特每日走勢。
- **預測準確度追蹤**：每週記錄預測值，下週以中油官方實際牌價自動比對，累積方向命中率與平均誤差，純客觀、無人工評分。
- **深色／淺色模式**、**社群分享**（LINE／Facebook／X／複製連結）、**RWD 響應式版面**。

## 📊 計算方法

台灣中油採「浮動油價機制」，以 7D3B 指標（70% 杜拜 ＋ 30% 北海布蘭特一週均價）計算週調整幅度。本站以最近 7 筆與前 7 筆有效報價的 7D3B 均價差，乘上參考匯率、除以每桶 158.987 公升換算為每公升成本變動，再依汽油浮動反映比例（約 0.9）估算下週牌價。實際牌價另受亞鄰最低價、平穩措施（緩漲）、貨物稅與營業稅等因素影響。

## 🔄 每週自動更新

`.github/workflows/update-data.yml` 每週一自動執行 `fetch-data.mjs`：重抓最新資料、回填上週預測的實際牌價、附加本週最新預測，執行 `node snapshot.mjs` 產生靜態頁面與網站地圖，測試通過且有變動時才推送並要求 GitHub Pages 重新建置。也可在 **Actions** 分頁手動觸發（Run workflow）。

`.github/workflows/announcement.yml` 在台灣時間週六、日 15:21 與 20:21 嘗試讀取[中油新聞稿](https://www.cpc.com.tw/News2/26)。執行 `node scripts/bulletin.mjs`、`node snapshot.mjs` 和 `node --test scripts/check.test.mjs` 可在本機重現。無法核對日期或價格時保留預測標示，週一若只有中油公告則暫停台塑試算，直到能源署新一期資料到齊。

## 🗂 資料來源

- 汽柴油零售價、國際原油行情：經濟部能源署「油價資訊管理與分析系統」（oil111）
- 原油報價：路透社
- 台幣兌美元匯率：中央銀行

## 🚀 部署（GitHub Pages ＋ 自訂網域）

1. 將所有檔案推送到 GitHub repo。
2. **Settings → Pages → Source** 選 `Deploy from a branch`，分支 `main`、資料夾 `/ (root)`。
3. 自訂網域：**Settings → Pages → Custom domain** 填入你的網域（GitHub 會自動產生 `CNAME` 檔）。
4. 於 Cloudflare 新增一筆 `CNAME` 記錄指向 `<帳號>.github.io`。首次簽發憑證時建議先設為「DNS only（灰雲）」，待 GitHub Pages 顯示憑證完成後再視需要改回 Proxied，並將 SSL/TLS 模式設為 **Full**。

## 📁 檔案結構

| 檔案 | 說明 |
|------|------|
| `index.html` | 首頁與試算工具，靜態內容由下方腳本同步 |
| `data.json` | 最新油價、國際原油與預測資料 |
| `history.json` | 歷次預測與驗證紀錄 |
| `fetch-data.mjs` | 每週資料更新與預測腳本 |
| `snapshot.mjs` | 同步首頁、各年度油價、準確度、方法和網站地圖 |
| `scripts/public-pages.mjs` | 產生靜態內容、各頁標題、摘要、主要網址和結構化資料 |
| `history/`、`accuracy/`、`method/` | 由腳本建立並隨資料更新發布的 HTML |
| `og.png` | 社群分享預覽圖 |
| `.github/workflows/update-data.yml` | 每週自動更新排程 |

## 維護公開頁面

在專案根目錄執行 `node snapshot.mjs` 和 `node --test scripts/check.test.mjs`。首頁的 `BEGIN`、`END` 註解之間與三個資料目錄的內容由腳本產生。改版時請編輯 `scripts/public-pages.mjs`，並一併提交更新的 HTML、`sitemap.xml`。各頁只在內容變動時更新日期。資料更新時，週末公告與週一預測共用同一個產生流程。

歷年均價按每次牌價適用的日數加權，跨年沿用上一期牌價。統計區間截至最後收錄的牌價日期。預測紀錄保存首次試算，公告後先用當期中油新聞稿比對，週一再回填能源署牌價。測試會核對各頁網址、站內連結及結構化資料，也會離線模擬新增一期預測和再次執行。

## ⚠️ 免責聲明

本專案為個人試作，非中油官方資訊。預測以公開資料簡化估算，未完整納入平穩措施、亞鄰最低價上限與稅費調整，可能與官方公告有出入，僅供參考，不構成任何投資或消費建議。

## 車主工具與維護

- 地圖在使用者開啟時才載入。可依中油、台塑體系、全國、台亞、福懋篩選站點，也可複選服務、定位、收藏或前往導航。未定位時預設台北，距離為直線距離。地圖瀏覽範圍會傳至 OpenStreetMap，定位結果不寫入本站儲存空間。收藏與油耗偏好存在瀏覽器。
- 執行 `python3 scripts/catalog.py stations` 即可整理[中油開放資料](https://data.gov.tw/dataset/6065)，按站代號比對[來速咖啡](https://vipmbr.cpc.com.tw/mbwebs/service_search.aspx?Mode=coffee)與[洗車名單](https://vipmbr.cpc.com.tw/mbwebs/service_search.aspx?Mode=wash)。排除停業、漁船、缺少合理座標或無一般汽柴油的站點。設施時間請向站方確認。
- 執行 `python3 scripts/formosa.py` 從[能源署加油站查詢](https://www2.moeaea.gov.tw/oil111/Dealer/GasStations)取得台塑石化供油站，再以電話及已核對的地址對應[全國](https://www.npcgas.com.tw/Location)、[台亞](https://www.formosaoil.com.tw/j2tk/cus/sta/Cc1s01.do?dc_btn_0=Func_Search&dc_srhtype_0=F)、[福懋](https://www.ftc.com.tw/oil/station_list.php)的服務資料。台塑體系包含上述品牌及其他業者。沒有服務紀錄時不推定該站適用品牌優惠。福懋營業時間每月第一週及新增站點時查詢。
- 全國使用品牌公布的座標。其他台塑體系站點以地址對照 [`scripts/locations.json`](scripts/locations.json)，格式為 `[來源, 緯度, 經度]`，地址異動需重新核對。門牌座標來自[內政部 TGOS 門牌資料彙整](https://github.com/zhengda/taiwan-address-data)，位置可能與實際入口有差距。OSM 座標取自 [Geofabrik 台灣圖資](https://download.geofabrik.de/asia/taiwan.html)（2026-12-17），© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，衍生座標資料依 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) 提供。未核對到座標的站點僅在列表提供地址導航，不標示距離。
- 優惠在 `index.html` 依品牌與日期人工維護，限期活動以台灣時間判斷起訖日。站點頁連至品牌優惠，參與活動的站點與支付限制請核對各活動官方公告。
- 執行 `python3 scripts/catalog.py vehicles` 更新[能源署耗能證明](https://data.gov.tw/dataset/6032)中的部分汽機車測試資料。日期為核發日，測試值與實際油耗可能不同。兩份資料採[政府資料開放授權條款第 1 版](https://data.gov.tw/license)，網站已篩選整理。
- 地圖沿用台北倒垃圾的街圖元件，授權見 `assets/streets.LICENSE` 與 `assets/vendor`。站點與車款每週嘗試更新，來源失敗時保留舊檔。信用卡活動需人工核對銀行條款，過期即隱藏。
- 新版預測在正向變動穿越 32.5、35、37.5 元時，依[中油計算表](https://vipmbr.cpc.com.tw/mbwebs/showpriceajust.aspx)簡化分段緩漲。若近 8 期至少 6 期持平，乘以變動期數除以 8，屬本站假設。保留第一筆已發布預測，未證實可提高未來命中率。
- 在專案根目錄執行 `node --test scripts/check.test.mjs` 檢查資料與預測。用 `python3 -m http.server 8127 --bind 127.0.0.1` 預覽。

## 選用串接

行事曆檔可直接使用。以下功能預設關閉，設定 GitHub Actions Variables 後可手動執行更新流程，將公開設定寫入 HTML。

- GA4 使用 `GA4_ID`。需訪客勾選頁尾同意後才載入，事件包含 open_stations、open_garage、open_deals、open_remind、vehicle_selected、station_navigate。請勿啟用會收集地圖連結或搜尋字詞的自動量測。
- Search Console 網址前置字元驗證使用 `SEARCH_VERIFICATION`，只填 HTML 標記中的 content 值。發布後至 Search Console 驗證並提交 sitemap.xml。
- LINE 僅適用專門供訂閱每週油價的官方帳號。將好友連結放入 `LINE_URL`，Messaging API 權杖只放進 Actions Secret `LINE_TOKEN`。設定 `LINE_ENABLED=true` 後才會於週一排程發送當期牌價給該帳號所有好友，可能使用付費訊息額度。手動觸發不發送。可用 `node scripts/line.mjs --preview` 預覽。
