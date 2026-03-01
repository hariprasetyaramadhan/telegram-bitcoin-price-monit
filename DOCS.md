This bot monitors Bitcoin (BTC) prices and can notify users via threshold alerts and periodic watch updates.

Commands

/start
Welcome message and quick action buttons.

/help
Shows usage examples.

/price
Shows the current BTC spot price in your preferred currency, plus 24h change and 24h high/low when available.

/setcurrency <CODE>
Sets your preferred 3-letter currency code.
Example: /setcurrency USD

/setalert <above|below> <price> [currency]
Creates an alert that triggers when BTC crosses above or below the threshold.
Examples:
/setalert above 70000 USD
/setalert below 60000

/alerts
Lists your active alerts.

/removealert <id>
Removes (disables) an alert by ID.

/watch [minutes]
Enables periodic BTC updates. Minutes must be 5 to 1440.
Examples:
/watch
/watch 30

/unwatch
Disables periodic updates.

Environment variables

Required
TELEGRAM_BOT_TOKEN
Telegram bot token.

Optional
MONGODB_URI
Enables persistence for alerts and watch notifications. If missing, the bot still runs, but alerts and watch are disabled.

PRICE_POLL_SECONDS
Polling loop interval in seconds. Default: 30.

DEFAULT_CURRENCY
Default currency code for new users. Default: USD.

DEFAULT_WATCH_INTERVAL_MIN
Default watch interval in minutes. Default: 60.

Setup

1) Install dependencies: npm install
2) Copy .env.sample to .env and fill TELEGRAM_BOT_TOKEN (and optionally MONGODB_URI)
3) Run locally: npm run dev

Deployment notes

1) The bot uses long polling and clears webhooks on startup.
2) The polling loop runs in-process; no worker is required.
3) Alerts and watch require MongoDB for persistence and background processing.
