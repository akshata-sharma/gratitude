# 🌻 Gratitude

> Anonymously appreciate your colleagues. Because people deserve to hear it.

Gratitude is a lightweight, open-source platform where teammates can send anonymous appreciation to each other. Messages are checked for positivity by AI before being stored and displayed as a beautiful floating wall.

## Features

- 🙏 **Anonymous thanks** — no login required
- ✅ **AI quality check** — Gemini ensures only positive messages are stored
- 🎞 **Rich messages** — GIFs (via GIPHY), image URLs, and emoji support
- 🏆 **Leaderboard** — ranked by appreciation received (week / month / all time)
- 🌊 **Floating wall** — recent thanks float across the background on every page load
- 🛡 **Rate limiting** — one submission per browser per day

## Stack

| Layer | Technology |
|---|---|
| Frontend | HTML + CSS + Vanilla JS |
| Hosting | GitHub Pages (free) |
| Backend | Google Apps Script (free) |
| Database | Google Sheets (free) |
| Sentiment check | Google Gemini API (free tier) |
| GIFs | GIPHY API (free tier) |

## Setup Guide

### 1. Google Sheet

Create a new Google Sheet called `KudosDB` with these headers in row 1:

```
A: Timestamp | B: Recipient | C: Message | D: GIF_URL | E: Image_URL | F: BrowserFingerprint | G: Approved
```

Copy the Sheet ID from the URL (the long string between `/d/` and `/edit`).

### 2. Apps Script

1. In your Sheet: **Extensions → Apps Script**
2. Paste the contents of `Code.gs` from this repo
3. Go to **Project Settings → Script Properties** and add:
   - `SHEET_ID` = your Sheet ID
   - `GEMINI_API_KEY` = your key from [aistudio.google.com](https://aistudio.google.com)
4. **Deploy → New Deployment → Web App**
   - Execute as: **Me**
   - Who has access: **Anyone**
5. Copy the Web App URL

### 3. Configure the frontend

Edit `config.js`:

```js
const CONFIG = {
  APPS_SCRIPT_URL: "paste your Web App URL here",
  ORG_NAME: "Your Company Name",
  GIPHY_API_KEY: "your Giphy API key",  // from developers.giphy.com
  RECIPIENTS: [
    "Alice Johnson",
    "Bob Smith",
    // ... add your team
  ]
};
```

### 4. Deploy to GitHub Pages

1. Push all files to your GitHub repo
2. Go to **Settings → Pages → Source: main / root**
3. Your site will be live at `https://yourusername.github.io/your-repo-name`

## Moderation

To delete a submission, simply delete the row from Google Sheets. The change will reflect on the site the next time the page loads (no cache to clear).

## File Structure

```
├── index.html          Main page — floating wall + submission form
├── leaderboard.html    Leaderboard page
├── style.css           All styles
├── app.js              Frontend logic
├── config.js           Your configuration (URLs, recipients, org name)
└── Code.gs             Google Apps Script backend (copy into Apps Script editor)
```

## License

MIT — use it, fork it, make your team happier.
