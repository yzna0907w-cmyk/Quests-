const fs = require('fs');
const { FILES, DEV_ID } = require('../config');
const { encrypt, decrypt } = require('./crypto');

const state = {
    users: {},
    blacklist: [],
    settings: { auto: false, limit: 15 },
    cooldowns: {}
};

function load() {
    try { if (fs.existsSync(FILES.DB)) { const raw = JSON.parse(fs.readFileSync(FILES.DB, 'utf8')); for (const u in raw) state.users[u] = { token: decrypt(raw[u].token), notify: raw[u].notify }; } } catch (e) {}
    try { if (fs.existsSync(FILES.BLACKLIST)) state.blacklist = JSON.parse(fs.readFileSync(FILES.BLACKLIST, 'utf8')); } catch (e) {}
    try { if (fs.existsSync(FILES.SETTINGS)) state.settings = { ...state.settings, ...JSON.parse(fs.readFileSync(FILES.SETTINGS, 'utf8')) }; } catch (e) {}
    try { if (fs.existsSync(FILES.OP)) state.cooldowns = JSON.parse(fs.readFileSync(FILES.OP, 'utf8')); } catch (e) {}
}

function saveUsers() {
    const enc = {};
    for (const u in state.users) enc[u] = { token: encrypt(state.users[u].token), notify: state.users[u].notify };
    fs.writeFileSync(FILES.DB, JSON.stringify(enc, null, 2));
}
function saveBlacklist() { fs.writeFileSync(FILES.BLACKLIST, JSON.stringify(state.blacklist, null, 2)); }
function saveSettings() { fs.writeFileSync(FILES.SETTINGS, JSON.stringify(state.settings, null, 2)); }
function saveCooldowns() { fs.writeFileSync(FILES.OP, JSON.stringify(state.cooldowns, null, 2)); }

function getUser(id) {
    if (!state.users[id]) state.users[id] = { token: '', notify: false };
    return state.users[id];
}

function getAllTokens() {
    const all = [];
    for (const u in state.users) {
        if (state.users[u].token) {
            all.push(...state.users[u].token.split('\n').filter(t => t.length > 20));
        }
    }
    return all;
}

function isOwner(id) { return id === DEV_ID; }

load();

module.exports = { state, load, saveUsers, saveBlacklist, saveSettings, saveCooldowns, getUser, getAllTokens, isOwner };
