# 台灣油價預測的視覺素材

## 首頁與圖示

- [油滴公路標誌](assets/icon.svg)用 SVG 畫出金黃色油滴、彎道與車道線。[共用頁首](scripts/public-pages.mjs)在標誌上疊加一條沿著彎道中心的路徑，用三道不同長度的光線畫出移動的車燈。瀏覽器分頁與[192 像素](assets/icon-192.png)及 [512 像素](assets/icon-512.png) 的手機圖示保留靜態標誌。
- [首頁](index.html)裡的地圖、優惠券、紀錄本、車輛、提醒與日夜切換圖示使用行內 SVG。字體由裝置的系統字型提供。
- [銀色跑車](assets/silver-coupe.webp)由 OpenAI 內建圖片生成工具依下方文字描述產生，輸入只有文字，未提供參考圖。透明 PNG 以原始尺寸 1983 × 793 轉為 WebP，保留透明度。車輛為示意圖，不代表特定廠牌或車款。
- [首頁](index.html)的 `lighting` SVG 依跑車原圖的座標繪製。車頭燈條、近燈與尾燈分別控制亮度，反光沿引擎蓋、車窗和車門的輪廓移動。更換車圖時，需要一併對齊 SVG 的燈具與裁切路徑。
- [橘色機車](assets/orange-motorcycle.webp)由 OpenAI 內建圖片生成工具依下方文字描述產生，未使用參考圖。透明 PNG 以 1536 × 1024 原始尺寸轉為 WebP。機車為示意圖，沒有指定廠牌或車款。`bikeLighting` SVG 沿著頭燈外圈點亮燈條，反光依序滑過前土除與油箱。
- 加油機、油管、油槍和加油口以 `refueling` SVG 繪製。汽車油槍斜接車側，機車油槍彎向油箱上方的加油口。金色光線從加油機沿油管移向車身，顯示窗會隨選擇的供油商與油品變化。進度條是動畫示意。
- [coast.css](assets/coast.css) 設定車輛位置、8 秒的光影循環與減少動態效果時的靜態燈光。[board.js](assets/board.js) 在選取的車輛圖片載入後啟動燈光，畫面捲離時暫停。[reading.css](assets/reading.css) 定義全站深淺配色。

## 插畫與分享圖

「油價提醒」沿用本站的日夜海岸插畫。車窗裡的柴犬、燈塔、海面、加油站與機車由 [index.html](index.html) 裡的 `stationScene` SVG 組成。

[driving.js](assets/driving.js) 的 `drawCard` 使用 Canvas 排版。分享圖依首頁選擇帶入跑車或機車，也可以選海岸插畫。圖片使用公開牌價，沒有個人定位或加油紀錄。[社群預覽圖](og.png) 由 `Driving.drawCard(true)` 產生，尺寸為 1200 × 630，不含會過期的牌價。

地圖使用第三方圖資和函式庫，來源與授權見 [README](README.md)、[街圖元件授權](assets/streets.LICENSE) 及 [vendor](assets/vendor/)。

## 橘色機車生成提示詞

```text
Use case: product-mockup
Asset type: a single transparent cutout for an original Taiwanese fuel website's live interactive illustration.
Create an exquisite studio product photograph of just ONE original modern petrol street motorcycle, a sleek compact sporty roadster with a clearly visible sculpted metallic tangerine ORANGE fuel tank at its top center, a round metal fuel cap on the top, a short low contoured black saddle, small compact LED headlight with white running light, small realistic mirrors, silver aluminium mechanical details, matte black engine and exhaust, black machined multi-spoke wheels with realistic rubber tires, disc brakes, gold front forks. Premium precision engineering, fresh dynamic styling, clean and understated, visually striking but plausible production bike, original design. No brand or logos, no lettering, no stickers, absolutely no text, no numbers, no visible license plate. The side facing the viewer has beautiful soft neutral silver and warm white reflections. The orange is warm bright citrus, no red paint, no blue, no purple, no green.
Bike facing to the LEFT. Nearly side profile with a slight front three-quarter view, so the front wheel is on the left, back wheel on right and front headlight and side of fuel tank both visible. Camera just above the tank, subtle view of the fuel cap so a nozzle can be drawn onto it later. Eye-level product shot, 85mm lens, both wheels straight on same horizontal baseline, bike standing upright on its side stand. No people, no rider, no helmet, no fuel nozzle, no gas pump, no hoses. No backdrop, no scene, no text, no floor. Transparent clear alpha all around, very soft contact shadow beneath tires. Wide landscape composition, whole bike centered and taking almost the entire frame, nothing cut off, very narrow margin on all sides. Realistic premium studio light, sharp, photorealistic, isolated.
```

## 銀色跑車生成提示詞

```text
Use case: product-mockup
Asset type: transparent cutout hero photograph for a premium Taiwanese automotive website.
A single original high-performance sports fastback coupe in satin liquid silver, presented like a meticulously art-directed minimalist premium technology product launch photograph. Beautiful clean bodywork, long sculpted hood, low stance, iconic smooth roofline, subtle aerodynamic front inlets, thin luminous cool white LED headlights, precision machined silver multi-spoke wheels with charcoal interiors, dark smoked windows, tiny sleek side mirrors, restrained and refined industrial design. No badge, no branding, no letters, no numbers, no license plate or mounting panel. Low camera near headlight height, long 85 mm lens. Seen almost side-on with a slight three-quarter front view, the front of the car points to the LEFT and towards camera a little, right side of the picture is the rear. The car is parked level on a perfectly horizontal baseline. Soft large studio lights create flowing smooth ribbons of pearl whites and subtle icy blue and graphite reflections in the metal, high-realism product shot, crisp lifelike detail. Entire isolated car centered in a wide horizontal 2.5:1 image, the whole car including both bumpers and every tire visible within frame, narrow margin all around. Preserve soft realistic black contact shadow under tires with transparent falloff if possible. True alpha transparency all around and behind the car. No environment, no background, no floor, no scenery, no pedestal, no writing, no logos, no people, no display interface.
```
