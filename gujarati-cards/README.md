# 🃏 Gujarati Card Games

**Free multiplayer card games: Mendicot, Satto, Kachu Phool, 420, Joker Game**

- No login required — just enter a nickname
- 2–8 players per room
- Share a 6-character code with friends
- Works on mobile & desktop
- Totally free to deploy and run

---

## 🚀 Deployment Guide (Step by Step)

### Step 1: Set up Supabase (free database + realtime)

1. Go to **https://supabase.com** → Sign up free (no credit card)
2. Click **New Project** → give it any name (e.g. "gujarati-cards")
3. Wait ~2 min for it to set up
4. Go to **SQL Editor** → click **New Query**
5. Copy everything from `supabase-schema.sql` in this project and paste it → click **Run**
6. Go to **Project Settings → API**
7. Copy:
   - **Project URL** → this is your `NEXT_PUBLIC_SUPABASE_URL`
   - **anon/public key** → this is your `NEXT_PUBLIC_SUPABASE_ANON_KEY`

### Step 2: Push to GitHub

1. Go to **https://github.com** → New repository → name it `gujarati-cards` → Public → Create
2. On your computer (or GitHub web editor):
```bash
git init
git add .
git commit -m "Initial commit"
git remote add origin https://github.com/YOUR_USERNAME/gujarati-cards.git
git push -u origin main
```

Or use **GitHub Desktop** app if you prefer no terminal.

### Step 3: Deploy on Vercel (free hosting)

1. Go to **https://vercel.com** → Sign up with GitHub
2. Click **Add New Project** → Import your `gujarati-cards` repo
3. In the **Environment Variables** section, add:
   - `NEXT_PUBLIC_SUPABASE_URL` = your Supabase URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = your Supabase anon key
4. Click **Deploy** → wait ~2 minutes
5. 🎉 Your game is live at `https://gujarati-cards.vercel.app`!

### Step 4: Share with friends

Send them the URL. They open it, enter a nickname, enter your 6-character room code, and join!

---

## 📱 Play Store (Later — after you've tested the web version)

Once your Vercel URL is working well:

1. Use **PWABuilder** (https://www.pwabuilder.com) — free
2. Enter your Vercel URL
3. It generates an Android APK for Play Store
4. Create a Google Play Developer account ($25 one-time fee)
5. Upload the APK

No extra code needed — the app already has PWA support (`manifest.json`).

---

## 🎮 Games Included

| Game | Players | Description |
|------|---------|-------------|
| Mendicot (મેંડીકોટ) | 4 | 2 teams, win tricks, collect four 10s |
| Satto (સત્તો) | 3–8 | Build sequences from 7♠, empty your hand |
| Kachu Phool (કાચૂ ફૂલ) | 3–6 | Avoid hearts & Queen of Spades |
| 420 (ચારસો વીસ) | 4 | Bid tricks, choose trump, race to 420 |
| Joker Game (જોકર ગેમ) | 4–6 | Wild jokers, trump selection, team play |

---

## 🔒 Privacy & Safety

- **No email, no password, no personal data** stored
- Players only need a nickname (stored locally in browser)
- Rooms auto-expire after game ends
- All RLS (Row Level Security) enabled on database
- No third-party ads or trackers
- Fully compliant with GDPR / Indian IT Act (no personal data = no liability)

---

## 🏗️ Project Structure

```
src/
├── app/
│   ├── page.tsx              ← Home: choose game, create/join room
│   ├── layout.tsx            ← Root layout + PWA meta
│   ├── globals.css           ← Card table styles
│   └── room/
│       └── [code]/
│           ├── page.tsx      ← Lobby: waiting room
│           └── game/
│               └── page.tsx  ← Live game table
├── components/
│   └── game/
│       ├── PlayingCard.tsx   ← Card component
│       ├── MendicotTable.tsx ← Mendicot game UI
│       ├── SattoTable.tsx    ← Satto game UI
│       └── GenericGameTable.tsx ← 420/Joker/Kachu UI
└── lib/
    ├── supabase/
    │   └── client.ts         ← Supabase setup + helpers
    └── games/
        ├── deck.ts           ← 52-card deck, shuffle, deal
        ├── mendicot.ts       ← Full Mendicot game engine
        ├── satto.ts          ← Full Satto game engine
        └── other-games.ts    ← Kachu Phool, 420, Joker engines
```

---

## 🛠️ Local Development

```bash
# Install dependencies
npm install

# Create your env file
cp .env.example .env.local
# Edit .env.local with your Supabase credentials

# Run locally
npm run dev
# Open http://localhost:3000
```

---

## ❓ Common Issues

**"Room not found"** — Make sure you ran the SQL schema in Supabase

**Cards not syncing** — Enable Realtime on Supabase:
- Dashboard → Database → Replication → enable for `rooms`, `players`, `messages` tables

**Build error on Vercel** — Check your env variables are set correctly in Vercel dashboard

---

## 🤝 Adding More Features Later

- **Emojis in chat** — already built-in
- **Game history** — add a `game_results` table in Supabase
- **Leaderboard** — same, query by nickname
- **Sound effects** — add audio files to `/public/sounds/`
- **Gujarati language UI** — replace English text in components

---

Built with ❤️ for Gujarati families everywhere.
