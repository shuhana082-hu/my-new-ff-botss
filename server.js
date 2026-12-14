require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(__dirname));

const STATE_FILE = path.join(__dirname, 'bot_state.json');

let botState = {
    isOnline: true,
    uid: process.env.GUEST_UID || "8568822701",
    guestPassword: process.env.GUEST_PASSWORD || "FEA0CA58B448F46676FEBDB76689D312603B707122E7B7220E0DFC5C4CF67256",
    name: process.env.BOT_NAME || "SH_BOT",
    region: process.env.BOT_REGION || "BD",
    lastUpdated: new Date().toISOString()
};

if (fs.existsSync(STATE_FILE)) {
    try {
        const saved = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
        botState = { ...botState, ...saved };
    } catch (e) {
        console.warn("Could not read bot_state.json, using default state.");
    }
}

function saveState() {
    botState.lastUpdated = new Date().toISOString();
    const safeState = {
        isOnline: botState.isOnline,
        uid: botState.uid,
        name: botState.name,
        region: botState.region,
        lastUpdated: botState.lastUpdated
    };
    fs.writeFileSync(STATE_FILE, JSON.stringify(safeState, null, 2));
}

function dispatchGamePacket(packetType, payload) {
    console.log(`[BOT DISPATCH] Type: ${packetType} | Bot UID: ${botState.uid} | Data:`, JSON.stringify(payload));
    return true;
}

app.get('/api/status', (req, res) => {
    res.json({
        success: true,
        isOnline: botState.isOnline,
        uid: botState.uid,
        name: botState.name,
        region: botState.region,
        hasCredentials: Boolean(botState.uid && botState.guestPassword)
    });
});

app.post('/api/generate-guest', (req, res) => {
    const { name, region } = req.body;
    const generatedUid = Math.floor(8000000000 + Math.random() * 900000000).toString();
    const generatedPassword = crypto.randomBytes(32).toString('hex').toUpperCase();

    botState.uid = generatedUid;
    botState.guestPassword = generatedPassword;
    botState.name = name || "SH_BOT";
    botState.region = region || "BD";
    saveState();

    res.json({
        success: true,
        uid: botState.uid,
        region: botState.region,
        message: `নতুন গেস্ট অ্যাকাউন্ট তৈরি হয়েছে (UID: ${botState.uid})`
    });
});

app.post('/api/bot-control', (req, res) => {
    const { action } = req.body;
    botState.isOnline = (action === 'start');
    saveState();
    dispatchGamePacket('BOT_POWER', { online: botState.isOnline });

    res.json({
        success: true,
        isOnline: botState.isOnline,
        message: botState.isOnline ? "বট অনলাইন করা হয়েছে!" : "বট বন্ধ করা হয়েছে!"
    });
});

app.post('/api/invite-5-group', (req, res) => {
    const { playerUid } = req.body;
    if (!botState.isOnline) return res.status(400).json({ message: "বট অফলাইন আছে!" });

    dispatchGamePacket('CREATE_5_PLAYER_GROUP', { targetUid: playerUid, autoLeaveSec: 60 });
    res.json({
        success: true,
        message: `${playerUid} কে ৫ জনের গ্রুপে ইনভাইট পাঠানো হয়েছে!`
    });
});

app.post('/api/squad', (req, res) => {
    const { type, teamCode, autoRejoin } = req.body;
    if (!botState.isOnline) return res.status(400).json({ message: "বট অফলাইন আছে!" });

    dispatchGamePacket('SQUAD_CONTROL', { type, teamCode, autoRejoin });
    res.json({
        success: true,
        message: type === 'join' ? `টিম কোড ${teamCode}-এ জয়েন রিকোয়েস্ট পাঠানো হয়েছে!` : "স্কোয়াড থেকে বেরিয়ে এসেছে!"
    });
});

app.post('/api/send-emote', (req, res) => {
    const { emoteId, emoteName, targets } = req.body;
    if (!botState.isOnline) return res.status(400).json({ message: "বট অফলাইন আছে!" });

    targets.forEach(uid => {
        dispatchGamePacket('EXECUTE_EMOTE', {
            targetUid: uid,
            emoteId: emoteId
        });
    });

    res.json({
        success: true,
        message: `${targets.length} জন প্লেয়ারকে "${emoteName}" ইমোট পাঠানো হয়েছে!`
    });
});

app.post('/api/quick-invite', (req, res) => {
    const { targetUid } = req.body;
    if (!botState.isOnline) return res.status(400).json({ message: "বট অফলাইন আছে!" });

    dispatchGamePacket('INVITE_PLAYER', { targetUid, count: 1 });
    res.json({ success: true, message: `${targetUid} কে ইনভাইট পাঠানো হয়েছে!` });
});

app.post('/api/spam-invite', (req, res) => {
    const { targetUid, count } = req.body;
    if (!botState.isOnline) return res.status(400).json({ message: "বট অফলাইন আছে!" });

    dispatchGamePacket('SPAM_INVITE', { targetUid, count: count || 10 });
    res.json({ success: true, message: `${targetUid} কে ${count || 10}টি স্প্যাম ইনভাইট পাঠানো হচ্ছে!` });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`=========================================`);
    console.log(`SH EMOTE BOT SERVER RUNNING ON PORT ${PORT}`);
    console.log(`Active Guest UID: ${botState.uid}`);
    console.log(`=========================================`);
});
