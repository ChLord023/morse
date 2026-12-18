# Morse Vision
以鏡頭追蹤食指敲擊、即時解碼國際摩斯密碼的靜態網頁。無後端、無 API 金鑰，所有影像推論在瀏覽器端進行。

## GitHub Pages 免費部署
1. GitHub 建立 public repository，例如 `morse-vision`。
2. 將本專案檔案上傳到 main 分支根目錄（index.html 必須位於根目錄）。
3. Settings → Pages → Build and deployment → Source: Deploy from a branch。
4. Branch: main，Folder: /(root)，Save。
5. 等待部署完成，開啟 GitHub 提供的 HTTPS 網址（通常為 https://你的帳號.github.io/morse-vision/）。
6. iOS 建議以 Safari 開啟，允許鏡頭存取。可加入主畫面。

## 使用
- 啟動鏡頭，讓鏡頭從側面看清楚完整手掌與食指，固定手機與手掌位置，維持光線均勻。預設後鏡頭，可切換。
- 先點「校準抬起」，抬起食指不動兩秒；再點「校準按下」，將食指按住桌面兩秒。
- 先抬起食指再開始敲擊。短按為點、長按為線，放開的間隔決定字母或空格。
- 預設短訊號基準 200 ms，長短分界 400 ms、字母間距 600 ms、單字間距 1400 ms。可依速度調整。
- 不開鏡頭也能用手動按鈕、空白鍵與 SOS 範例測試。
- 變換鏡頭位置、手掌角度或換手後，需重新校準。

## 開發與限制
- 使用 MediaPipe Hand Landmarker 0.10.21 的 CDN 及 Google 公開模型；啟動時需要網路下載程式和模型，無需付費 API。
- 影像不會送往伺服器；CDN 僅下載資源。鏡頭需 HTTPS 或 localhost。
- 本版以校準後的指尖相對掌心位移作為接觸桌面的近似判斷，並用遲滯和去抖動降低誤判。並非真正量測接觸力，遮擋、低幀率或手掌移動都會降低準確性。
- 建議從較慢速度開始。實機拍攝效果、iOS 各版本相容性仍需驗證。
- 本地開發：`python3 -m http.server 8000`，在本機瀏覽器開啟 http://localhost:8000。
- 測試解碼邏輯：`node --test tests.mjs`（Node 22+）。
- 參考：https://developers.google.com/edge/mediapipe/solutions/vision/hand_landmarker/web_js
