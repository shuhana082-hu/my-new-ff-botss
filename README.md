# SH Emote Bot — Flat GitHub Ready Bundle

সব ফাইল সরাসরি রুট লেভেলে রাখা হয়েছে (কোনো `public` ফোল্ডার নেই), যাতে GitHub ওয়েব আপলোড থেকে সহজেই আপলোড করা যায়:

- `index.html` — মোবাইল-ফার্স্ট ডার্ক ও নিওন-পার্পল ওয়েব প্যানেল
- `server.js` — Node.js + Express ব্যাকএন্ড API সার্ভার
- `package.json` — প্রয়োজনীয় প্যাকেজের তালিকা
- `.env.example` — গেস্ট অ্যাকাউন্ট UID, পাসওয়ার্ড ও রিজিওন কনফিগারেশন টেমপ্লেট

## সেটআপ ও চালানোর নিয়ম

1. ফাইলগুলো আনজিপ করে রুট ফোল্ডারে যান:
   ```bash
   cp .env.example .env
   npm install
   npm start
   ```
2. ব্রাউজারে খুলুন:
   ```text
   http://localhost:3000
   ```
