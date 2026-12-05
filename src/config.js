const path = require('path');
const fs = require('fs');
require('dotenv').config();

const ROOT = path.join(__dirname, '..');

// يقرأ من PANEL_TOKEN أو DISCORD_TOKEN (عشان يتوافق مع كل الاستضافات)
const HARDCODED_TOKEN = process.env.PANEL_TOKEN || process.env.DISCORD_TOKEN || "ضع_التوكن_هنا";
const HARDCODED_OWNER_ID = process.env.OWNER_ID || "ضع_الايدي_هنا";

process.env.PANEL_TOKEN = HARDCODED_TOKEN;
process.env.OWNER_ID = HARDCODED_OWNER_ID;

if (!process.env.PANEL_TOKEN || process.env.PANEL_TOKEN === "ضع_التوكن_هنا") {
    console.error('[-] الرجاء وضع التوكن في متغيرات البيئة!');
    process.exit(1);
}

const EMBED_ICON = 'https://cdn.discordapp.com/attachments/1503335362146074694/1563797562782388275/a27cfb4e5b0f87c61c8b9d231e64cde7.jpg';
const EMBED_BANNER = 'https://cdn.discordapp.com/attachments/1503335362146074694/1563797562438324314/file_00000000a7ec81f4ab0e173e5ff2fa72.png';

const DEV_ID = process.env.OWNER_ID;
const QUEST_PATH = path.join(ROOT, 'quest-tool');

const FILES = {
    db: path.join(ROOT, 'db.json'),
    premium: path.join(ROOT, 'premium_users.json'),
    settings: path.join(ROOT, 'settings.json'),
    whitelist: path.join(ROOT, 'whitelist.json'),
    blacklist: path.join(ROOT, 'blacklist.json'),
    opCooldowns: path.join(ROOT, 'operation_cooldowns.json'),
    operations: path.join(ROOT, 'operations.json')
};

const OP_COOLDOWN_MS = 60 * 60 * 1000;
const CLICK_COOLDOWN_MS = 10 * 1000;
const EVAL_COOLDOWN_MS = 5 * 1000;
const EVAL_MAX_LENGTH = 2000;
const BOT_VERSION = '2.0.0';

const LOCAL_TSX = path.join(QUEST_PATH, 'node_modules', '.bin', process.platform === 'win32' ? 'tsx.cmd' : 'tsx');
const USE_LOCAL_TSX = fs.existsSync(LOCAL_TSX);
const TSX_PATH = USE_LOCAL_TSX ? LOCAL_TSX : 'npx';
const TSX_ARGS = USE_LOCAL_TSX ? ['bot.ts'] : ['tsx', 'bot.ts'];

module.exports = {
    ROOT, EMBED_ICON, EMBED_BANNER, DEV_ID, QUEST_PATH, FILES,
    OP_COOLDOWN_MS, CLICK_COOLDOWN_MS, EVAL_COOLDOWN_MS, EVAL_MAX_LENGTH,
    TSX_PATH, TSX_ARGS, BOT_VERSION
};
