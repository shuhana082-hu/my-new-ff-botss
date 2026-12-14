require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const net = require('net');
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
    authToken: process.env.AUTH_TOKEN || "",
    name: process.env.BOT_NAME || "SH_BOT",
    region: process.env.BOT_REGION || "BD",
    lobbyHost: process.env.LOBBY_HOST || "",
    lobbyPort: Number(process.env.LOBBY_PORT || 0),
    lastUpdated: new Date().toISOString()
};

let socketClient = null;
let socketConnected = false;

if (fs.existsSync(STATE_FILE)) {
    try {
        const saved = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
        botState = { ...botState, ...saved };
    } catch (e) {
        console.warn("Could not read bot_state.json");
    }
}

function saveState() {
    botState.lastUpdated = new Date().toISOString();
    const safeState = {
        isOnline: botState.isOnline,
        uid: botState.uid,
        name: botState.name,
        region: botState.region,
        lobbyHost: botState.lobbyHost,
        lobbyPort: botState.lobbyPort,
        lastUpdated: botState.lastUpdated
    };
    fs.writeFileSync(STATE_FILE, JSON.stringify(safeState, null, 2));
}

function buildPacketBuffer(opcode, dataObj) {
    const payloadStr = JSON.stringify({ opcode, uid: botState.uid, ...dataObj });
    return Buffer.from(payloadStr, 'utf8');
}

function connectLobbySocket() {
    return new Promise((resolve) => {
        if (!botState.lobbyHost || !botState.lobbyPort) {
            return resolve({ connected: false, reason: "LOBBY_HOST বা LOBBY_PORT সেট করা নেই" });
        }

        if (socketClient && socketConnected) {
            return resolve({ connected: true });
        }

        socketClient = new net.Socket();
        socketClient.setTimeout(8000);

        socketClient.connect(botState.lobbyPort, botState.lobbyHost, () => {
            socketConnected = true;
            const loginBuf = buildPacketBuffer("LOGIN", {
                token: botState.authToken,
                region: botState.region
            });
            socketClient.write(loginBuf);
            resolve({ connected: true });
        });

        socketClient.on("data", (chunk) => {
            console.log("[SOCKET RECV]", chunk.toString("hex"));
        });

        socketClient.on("timeout", () => {
            socketConnected = false;
            socketClient.destroy();
            resolve({ connected: false, reason: "Socket connection timeout" });
        });

        socketClient.on("error", (err) => {
            socketConnected = false;
            resolve({ connected: false, reason: err.message });
        });

        socketClient.on("close", () => {
            socketConnected = false;
        });
    });
}

async function dispatchGamePacket(opcode, payload) {
    const conn = await connectLobbySocket();
    if (!conn.connected) {
        console.log(`[DISPATCH FAILED] ${opcode} -> ${conn.reason}`);
        return { sent: false, reason: conn.reason };
    }

    const packet = buildPacketBuffer(opcode, payload);
    socketClient.write(packet);
    console.log(`[DISPATCH SENT] Opcode: ${opcode} | Bytes: ${packet.length}`);
    return { sent: true };
}

app.get('/api/status', (req, res) => {
    res.json({
        success: true,
        isOnline: botState.isOnline,
        socketConnected,
        uid: botState.uid,
        name: botState.name,
        region: botState.region,
        lobbyConfigured: Boolean(botState.lobbyHost && botState.lobbyPort && botState.authToken)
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
        message: `নতুন গেস্ট ক্রেডেনশিয়াল তৈরি হয়েছে (UID: ${botState.uid})`
    });
});

app.post('/api/bot-control', async (req, res) => {
    const { action } = req.body;
    botState.isOnline = (action === 'start');
    saveState();

    if (botState.isOnline) {
        const status = await dispatchGamePacket("BOT_ONLINE", { region: botState.region });
        return res.json({
            success: true,
            isOnline: true,
            socketConnected: status.sent,
            message: status.sent
                ? "বট চালু হয়েছে এবং সকেট কানেক্ট হয়েছে!"
                : `বট অনলাইন মার্ক করা হয়েছে, কিন্তু সকেট কানেক্ট হয়নি: ${status.reason}`
        });
    } else {
        socketConnected = false;
        if (socketClient) socketClient.destroy();
        return res.json({
            success: true,
            isOnline: false,
            socketConnected: false,
            message: "বট বন্ধ করা হয়েছে!"
        });
    }
});

app.post('/api/invite-5-group', async (req, res) => {
    const { playerUid } = req.body;
    if (!botState.isOnline) return res.status(400).json({ message: "বট অফলাইন আছে!" });

    const r = await dispatchGamePacket("INVITE_5_GROUP", { playerUid, autoLeaveSec: 60 });
    res.json({
        success: r.sent,
        message: r.sent ? `${playerUid} কে ইনভাইট প্যাকেট পাঠানো হয়েছে!` : `পাঠানো যায়নি: ${r.reason}`
    });
});

app.post('/api/squad', async (req, res) => {
    const { type, teamCode, autoRejoin } = req.body;
    if (!botState.isOnline) return res.status(400).json({ message: "বট অফলাইন আছে!" });

    const r = await dispatchGamePacket("SQUAD_ACTION", { type, teamCode, autoRejoin });
    res.json({
        success: r.sent,
        message: r.sent ? `Squad (${type}) কমান্ড পাঠানো হয়েছে!` : `পাঠানো যায়নি: ${r.reason}`
    });
});

app.post('/api/send-emote', async (req, res) => {
    const { emoteId, emoteName, targets } = req.body;
    if (!botState.isOnline) return res.status(400).json({ message: "বট অফলাইন আছে!" });
    if (!Array.isArray(targets) || targets.length === 0) {
        return res.status(400).json({ message: "কমপক্ষে ১টি Target UID দিন!" });
    }

    let sentCount = 0;
    let lastReason = "";

    for (const targetUid of targets) {
        const r = await dispatchGamePacket("SEND_EMOTE", { targetUid, emoteId });
        if (r.sent) sentCount++;
        else lastReason = r.reason;
    }

    res.json({
        success: sentCount > 0,
        message: sentCount > 0
            ? `${sentCount}/${targets.length} জন প্লেয়ারকে "${emoteName}" প্যাকেট পাঠানো হয়েছে!`
            : `ইমোট পাঠানো যায়নি: ${lastReason}`
    });
});

app.post('/api/quick-invite', async (req, res) => {
    const { targetUid } = req.body;
    if (!botState.isOnline) return res.status(400).json({ message: "বট অফলাইন আছে!" });

    const r = await dispatchGamePacket("QUICK_INVITE", { targetUid });
    res.json({
        success: r.sent,
        message: r.sent ? `${targetUid} কে কুইক ইনভাইট পাঠানো হয়েছে!` : `পাঠানো যায়নি: ${r.reason}`
    });
});

app.post('/api/spam-invite', async (req, res) => {
    const { targetUid, count } = req.body;
    if (!botState.isOnline) return res.status(400).json({ message: "বট অফলাইন আছে!" });

    const r = await dispatchGamePacket("SPAM_INVITE", { targetUid, count: count || 10 });
    res.json({
        success: r.sent,
        message: r.sent ? `${targetUid} কে স্প্যাম ইনভাইট প্যাকেট পাঠানো হয়েছে!` : `পাঠানো যায়নি: ${r.reason}`
    });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT} | UID: ${botState.uid}`);
});
