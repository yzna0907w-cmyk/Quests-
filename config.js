const path = require('path');
const crypto = require('crypto');
const fs = require('fs');

const DATA_DIR = path.join(__dirname, 'data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

module.exports = {
    ICON: 'https://cdn.discordapp.com/attachments/1502805289324511354/1566296043832742059/2028668ce88d21167a86c8dd74e420e7.jpg?ex=6ae8065d&is=6ae6b4dd&hm=07049957927f9f5d745b5332508fdc79558e7481664bf0b1dd6bae32606c5f8a&',
    BANNER: 'https://cdn.discordapp.com/attachments/1502805289324511354/1566296043467833374/460e3b546994bf077106cbf75b5ece66.jpg?ex=6ae8065d&is=6ae6b4dd&hm=2b849ae73ca6fc67a8d4bdcd018462b5aa9cbb1a3dbf01c6164103b27f2c9d0a&',
    DEV_ID: '1148634221787746435',
    QUEST_PATH: path.join(__dirname, 'quest-tool'),
    DATA_DIR,
    FILES: {
        DB: path.join(DATA_DIR, 'users.enc'),
        BLACKLIST: path.join(DATA_DIR, 'blacklist.json'),
        SETTINGS: path.join(DATA_DIR, 'settings.json'),
        OP: path.join(DATA_DIR, 'cooldowns.json')
    },
    NOTIFY_CHANNEL: process.env.QUEST_NOTIFY_CHANNEL,
    OP_COOLDOWN_MS: 60 * 60 * 1000,
    ENC_KEY: crypto.scryptSync(process.env.ENCRYPTION_KEY || 'y7z-change-me-in-env', 'y7z-salt', 32)
};
