<div align="center">

# 🔥 GIF Roaster

### *The AI that watches your GIFs and absolutely destroys them.*

[![Node.js](https://img.shields.io/badge/Node.js-18+-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org)
[![Express](https://img.shields.io/badge/Express-4.x-000000?style=for-the-badge&logo=express&logoColor=white)](https://expressjs.com)
[![Gemini](https://img.shields.io/badge/Gemini_2.0_Flash-Vision-4285F4?style=for-the-badge&logo=google&logoColor=white)](https://ai.google.dev)
[![Giphy](https://img.shields.io/badge/Giphy_API-Powered-FF6666?style=for-the-badge&logo=giphy&logoColor=white)](https://developers.giphy.com)

<br/>

> *"I showed it a GIF of my dog tripping over. It called my dog 'a four-legged embodiment of every bad decision I've ever made.' I cried. My dog didn't care."*

<br/>

**[ [Try it Locally](#-getting-started) · [How it Works](#-how-it-works) · [Features](#-features) ]**

</div>

---

## 💀 What Is This?

You know those GIFs. The ones where someone falls off a skateboard, or a cat knocks something off a table with zero remorse, or an F1 driver parks their 200mph car in the gravel for fun.

**GIF Roaster** lets you point Google's Gemini AI Vision at any GIF and watch it deliver a contextual, savage, word-by-word roast in real time.

Three modes. Zero mercy. One download button so you can share the carnage.

---

## ⚡ Features

| Feature | What it actually does |
|---|---|
| 🔍 **Giphy Search** | Find any GIF ever made. Then destroy it. |
| 📸 **Frame Extraction** | Secretly captures 3 snapshots mid-animation via HTML5 Canvas, so the AI sees the GIF, not just a frozen thumbnail. |
| 🤖 **Gemini Vision Streaming** | Word-by-word roast streamed live from Gemini 2.0 Flash. Watching the AI "think" in real time is half the fun. |
| 🌶️ **3 Roast Modes** | **Mild** (gentle teasing), **Savage** (zero filter), **Steiner Mode** (you get Guenther's full Italian fury, with F1 analogies) |
| ⚡ **RPM Gauge** | A fully animated F1 speedometer that revs while the AI thinks and lands on a *Harshness Score* out of 100. |
| 📥 **Meme Card Export** | Downloads a branded 820×440 PNG card — GIF frame on the left, the roast on the right — ready to send to your group chat. |
| 🌌 **Space + F1 Theme** | Pitch black. 200 animated stars. Orbitron font. Neon red. Because why not. |

---

## 🏎️ The Three Roast Modes (In Order of Psychological Damage)

```
🌶️  MILD          →  "Friendly teasing. Like your mum roasting you."
💀  SAVAGE         →  "No survivors. The AI has no conscience."
🏎️  STEINER MODE  →  "Guenther Steiner sees your GIF. He is NOT happy."
```

Steiner Mode sample output (actual AI response):
> *"This is like watching a Haas in Monaco — spectacular failure, completely predictable, and somehow still painful to witness. What were they thinking?! Even Magnussen would not do this, and Magnussen does EVERYTHING wrong."*

---

## 🚀 How It Works

```
You search a GIF
       ↓
Giphy API returns results (via backend proxy)
       ↓
You pick a victim
       ↓
Frontend captures 3 frames from the animated GIF using HTML5 Canvas
       ↓
Frames are sent to the Node.js backend
       ↓
Backend sends frames + a spicy prompt to Gemini 2.0 Flash Vision API
       ↓
Gemini streams back a roast, word by word
       ↓
RPM gauge revs up, then lands on the Harshness Score
       ↓
You download the Roast Card and send it to your friend
       ↓
You lose a friend
```

---

## 🛠️ Tech Stack

- **Backend:** Node.js · Express.js
- **AI:** Google Gemini 2.0 Flash (Vision + Streaming)
- **GIF Source:** Giphy API
- **Frontend:** Vanilla JavaScript · HTML5 Canvas · CSS3
- **Frame Extraction:** HTML5 Canvas API (no libraries, zero dependencies on the frontend)
- **Streaming:** Server-Sent Events (SSE) over a POST endpoint

---

## 🏁 Getting Started

### Prerequisites

- Node.js 18+
- A [Giphy API key](https://developers.giphy.com/) (free)
- A [Google Gemini API key](https://aistudio.google.com/) (free tier = 1,500 roasts/day)

### Setup

```bash
# 1. Clone the repo
git clone https://github.com/yourusername/gif-roaster.git
cd gif-roaster

# 2. Install dependencies
npm install

# 3. Create your .env file
cp .env.example .env
# Then fill in your API keys in .env

# 4. Start the server
npm start

# 5. Open your browser
# → http://localhost:3000
```

### `.env` file

```env
GIPHY_API_KEY=your_giphy_api_key_here
GEMINI_API_KEY=your_gemini_api_key_here
PORT=3000
```

---

## 📁 Project Structure

```
gif-roaster/
├── server.js          ← Express backend (API proxy + Gemini streaming)
├── .env               ← Your API keys (DO NOT COMMIT THIS)
├── .env.example       ← Template for .env
├── package.json
└── public/
    ├── index.html     ← App structure
    ├── style.css      ← Space + F1 dark theme
    └── app.js         ← All frontend logic
```

---

## 🔑 API Notes

- **Giphy Free Tier:** No daily limit, but keep it reasonable.
- **Gemini 2.0 Flash Free Tier:** 15 requests/minute · 1,500 requests/day. If you get a 429, just wait ~60 seconds and try again. The API is not impressed by your impatience.

---

## 🤝 Contributing

Found a bug? Got an idea for a 4th roast mode? (*"Gordon Ramsay Mode"? "Disappointed Professor Mode"?*)

Pull requests welcome. Open an issue. Or just roast a GIF about it and send it to me.

---

## ⚠️ Disclaimer

GIF Roaster is a portfolio project built for fun and to demonstrate AI vision API integration, streaming, and full-stack web development.

The AI's roasts are AI-generated. Any resemblance to genuine opinions about your GIFs, your taste in GIFs, or your decision-making in selecting GIFs is purely coincidental and entirely accurate.

---

<div align="center">

Made with 🔥 · Node.js · Gemini AI · and absolutely zero chill

*"Every GIF deserves a second opinion. Usually a brutal one."*

</div>
