# 聯大智能班車查詢系統

以 Node.js + Express 提供 API 與靜態網站，前端使用 HTML 與 Tailwind CSS CDN，採黑、灰、藍色系並以手機操作為優先。學生可依出發地、目的地和日期情境查詢路線方向與搭乘限制，也可查看站點導引、建立瀏覽器提醒，並向校園公車問答助手提問。Tailwind CDN 需要用戶端可連線至 CDN。

## 專案目錄

```text
.
├── .env.example
├── .gitignore
├── package.json
├── README.md
├── server.js
├── src/
│   └── data/
│       ├── routes.js
│       └── stops.js
└── public/
    ├── app.js
    ├── index.html
    ├── styles.css
    └── images/
        └── official-route-map.png
```

## 本機執行

需求：Node.js 20–24、npm。專案以 `.node-version` 建議使用 Node.js 22.22.0。

```bash
npm install
npm start
```

瀏覽 `http://localhost:3000`。若要使用其他埠，設定 `PORT` 環境變數。`npm run dev` 會使用 Node 的 watch 模式。

## API

- `GET /api/health`：服務健康狀態。
- `GET /api/routes`：取得路線資料與資料提醒。
- `GET /api/stops`：取得站點資料；目前座標尚未由校方核定，前端提供地名地圖搜尋連結。
- `GET /api/search?from=八甲校區&to=二坪山校區&dayType=class_day`：依出發地、目的地及日期情境篩選路線。
- `POST /api/assistant`：JSON body `{ "message": "八甲去二坪山怎麼搭？" }`，提供校園交通問答。
- `GET /api/assistant/status`：檢查伺服器是否讀到 AI 金鑰，不會回傳金鑰內容。

日期情境值：`class_day`、`holiday`、`makeup_workday`、`return_day`。

## 資料維護

路線設定位於 `src/data/routes.js`，實際班次位於 `src/data/schedules.js`，站點設定位於 `src/data/stops.js`。班次依使用者提供的 115 學年度第 1 學期八甲、二坪山、苗栗火車站時刻表，以及 5815 乘車資訊整理；頁面會在結果卡片標示來源。官方路線圖中理工一館、電資學院為只能下車站點；八甲校內招呼站間不提供短程上下車。站點導引可展開官方路線圖，也可用 Google Maps 地名搜尋；目前沒有校方核定座標。

時刻表適用學期與臨時異動仍應由維護者確認；使用者出發前應查看最新公告。收休日加班車限假期最後一日，若逢補班、補課週或單一休假日則停駛。

### 智慧推薦、提醒與 AI 助手

- 推薦依目的地、行駛方向及日期情境篩選與排序。由於目前沒有可驗證的班次時間或即時到站資料，結果不宣稱最快、最早或即將到站。
- 搭車提醒由瀏覽器計時，使用者需授權通知並保持頁面開啟；它不是背景推播，也不會自動連動班車時間。
- 未設定 `OPENAI_API_KEY` 時，問答 API 使用內建校園交通知識回覆，聊天畫面會顯示備援原因。若要啟用 OpenAI 相容的 Chat Completions API，在 Render 環境變數設定 `OPENAI_API_KEY`，可選擇設定 `OPENAI_MODEL` 與 `OPENAI_API_URL`。不要將金鑰放在前端或提交到 GitHub。AI 回答仍應以官方公告核對班次。

若問答仍沒有 AI 回覆，開啟部署網址的 `/api/assistant/status` 確認 `configured` 是否為 `true`；再查看 Render Logs 中的 `AI provider HTTP` 訊息。常見原因是金鑰無效、模型名稱不正確、供應商額度不足，或自訂 API URL 不是相容的 Chat Completions endpoint。

## 推送至 GitHub

在 GitHub 建立空白 repository，然後於專案目錄執行：

```bash
git init
git add .
git commit -m "Build NUK shuttle query MVP"
git branch -M main
git remote add origin https://github.com/你的帳號/你的repository.git
git push -u origin main
```

請勿提交 `.env` 或任何秘密值；`.gitignore` 已排除 `.env` 與 `node_modules`。

## 部署到 Render Web Service

1. 登入 Render，選擇 **New + → Web Service**，連接上述 GitHub repository。
2. Runtime 選 **Node**，Build Command 填 `npm install`。
3. Start Command 填 `npm start`。
4. 建立服務並等待部署完成。伺服器會綁定 `0.0.0.0`，並使用 Render 注入的 `PORT`。
5. 開啟 Render 提供的網址，確認首頁正常；也可檢查 `/api/health`。
6. 若啟用 AI 問答，在 Render 的 **Environment** 頁面新增 `OPENAI_API_KEY`（以及需要時的模型或 API URL）；不設定也能使用內建知識回覆。

Render 環境變數通常不必手動設定 `PORT`。本機可複製 `.env.example` 為 `.env`，並填入 `PORT=3000`；目前程式以平台環境變數或預設 3000 埠啟動，不依賴 dotenv 套件。

## 架構

```mermaid
flowchart LR
  Student[學生手機／桌面瀏覽器] --> UI[HTML + Tailwind CSS]
  UI --> Express[Node.js + Express]
  UI --> Maps[Google Maps 地名搜尋連結]
  UI --> Notify[瀏覽器通知與頁面計時提醒]
  Express --> API[路線／站點／推薦 API]
  Express --> Assistant[AI 問答 API]
  Assistant --> Provider[可選 AI 服務；無金鑰時走內建知識回覆]
  API --> Data[(routes.js + stops.js)]
  School[學校公告／路線資料] -.人工核對更新.-> Data
  Bus[苗栗客運公告／5815資料] -.人工核對更新.-> Data
  Express --> Render[Render Web Service]
  GitHub[GitHub Repository] --> Render
```

