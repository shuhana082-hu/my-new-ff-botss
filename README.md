# SH Emote Bot — All-in-One GitHub Ready Bundle (v3)

সব ফাইল সরাসরি রুট লেভেলে রাখা হয়েছে (কোনো সাব-ফোল্ডার নেই):

- `index.html` — মোবাইল-ফার্স্ট ওয়েব কন্ট্রোল প্যানেল
- `server.js` — TCP Socket Runner সহ Node.js + Express সার্ভার
- `package.json` — প্রয়োজনীয় প্যাকেজের তালিকা
- `.env.example` — গেস্ট UID, গেস্ট পাসওয়ার্ড, Lobby Host/Port ও Token কনফিগারেশন টেমপ্লেট

## সেটআপ ও চালানোর নিয়ম

1. `.env.example` কপি করে `.env` তৈরি করুন এবং প্রয়োজনীয় মান বসান:
   ```bash
   cp .env.example .env
   npm install
   npm start
   ```
2. Build Command: `npm install`
3. Start Command: `npm start`
