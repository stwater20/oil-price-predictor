# 台灣油價預測的視覺素材

## 首頁與圖示

- [油滴公路標誌](assets/icon.svg)用 SVG 畫出金黃色油滴、彎道與車道線。[共用頁首](scripts/public-pages.mjs)在標誌上疊加一條沿著彎道中心的路徑，用三道不同長度的光線畫出移動的車燈。瀏覽器分頁與[192 像素](assets/icon-192.png)及 [512 像素](assets/icon-512.png) 的手機圖示保留靜態標誌。
- [首頁](index.html)裡的地圖、優惠券、紀錄本、車輛、提醒與日夜切換圖示使用行內 SVG。字體由裝置的系統字型提供。
- [銀色跑車](assets/silver-coupe.webp)由 OpenAI 內建圖片生成工具依下方文字描述產生，輸入只有文字，未提供參考圖。透明 PNG 以原始尺寸 1983 × 793 轉為 WebP，保留透明度。車輛為示意圖，不代表特定廠牌或車款。
- [首頁](index.html)的 `lighting` SVG 依跑車原圖的座標繪製。車頭燈條、近燈與尾燈分別控制亮度，反光沿引擎蓋、車窗和車門的輪廓移動。更換車圖時，需要一併對齊 SVG 的燈具與裁切路徑。
- 加油機、油管、油槍和車身加油口以 `refueling` SVG 繪製。金色光線從加油機沿油管移向車身，顯示窗會隨選擇的供油商與油品變化。進度條是動畫示意。
- [coast.css](assets/coast.css) 設定車身銀色調、8 秒的光影循環與減少動態效果時的靜態燈光。[board.js](assets/board.js) 在跑車圖片載入後啟動燈光，畫面捲離時暫停。[reading.css](assets/reading.css) 定義全站深淺配色。

## 插畫與分享圖

「油價提醒」沿用本站的日夜海岸插畫。車窗裡的柴犬、燈塔、海面、加油站與機車由 [index.html](index.html) 裡的 `stationScene` SVG 組成。

[driving.js](assets/driving.js) 的 `drawCard` 使用 Canvas 排版，預設畫跑車加油版，也可以選海岸插畫版。分享圖使用公開牌價，沒有個人定位或加油紀錄。[社群預覽圖](og.png) 由 `Driving.drawCard(true)` 產生，尺寸為 1200 × 630，不含會過期的牌價。

地圖使用第三方圖資和函式庫，來源與授權見 [README](README.md)、[街圖元件授權](assets/streets.LICENSE) 及 [vendor](assets/vendor/)。

## 銀色跑車生成提示詞

```text
Use case: product-mockup
Asset type: transparent cutout hero photograph for a premium Taiwanese automotive website.
A single original high-performance sports fastback coupe in satin liquid silver, presented like a meticulously art-directed minimalist premium technology product launch photograph. Beautiful clean bodywork, long sculpted hood, low stance, iconic smooth roofline, subtle aerodynamic front inlets, thin luminous cool white LED headlights, precision machined silver multi-spoke wheels with charcoal interiors, dark smoked windows, tiny sleek side mirrors, restrained and refined industrial design. No badge, no branding, no letters, no numbers, no license plate or mounting panel. Low camera near headlight height, long 85 mm lens. Seen almost side-on with a slight three-quarter front view, the front of the car points to the LEFT and towards camera a little, right side of the picture is the rear. The car is parked level on a perfectly horizontal baseline. Soft large studio lights create flowing smooth ribbons of pearl whites and subtle icy blue and graphite reflections in the metal, high-realism product shot, crisp lifelike detail. Entire isolated car centered in a wide horizontal 2.5:1 image, the whole car including both bumpers and every tire visible within frame, narrow margin all around. Preserve soft realistic black contact shadow under tires with transparent falloff if possible. True alpha transparency all around and behind the car. No environment, no background, no floor, no scenery, no pedestal, no writing, no logos, no people, no display interface.
```
