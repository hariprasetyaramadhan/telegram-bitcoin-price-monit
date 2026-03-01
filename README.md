Telegram bot for monitoring Bitcoin (BTC) price with on-demand lookups, user currency preference, threshold alerts, and periodic watch notifications.

Quick start

1) Install: npm install
2) Create .env from .env.sample and set TELEGRAM_BOT_TOKEN
3) Run: npm run dev

Notes

Alerts and watch notifications require MongoDB (set MONGODB_URI). Without MongoDB, the bot still works for /price and /setcurrency (in-memory only).

Data is informational only and not financial advice.
