const fs = require('fs');
const { FILES } = require('./config');

const state = {
    db: {},
    premiumUsers: [],
    whitelist: {},
    blacklist: [],
    operationCooldowns: {},
    operations: { total: 0, success: 0, failed: 0, lastOp: null },
    MAX_CONCURRENT: 15,
    activeUsers: new Set(),
    activeProcesses: new Map(),
    queueList: [],
    clickCooldowns: new Map(),
    evalCooldowns: new Map()
};

function loadJson(file, fallback) {
    try {
        if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch (e) {}
    return fallback;
}

function loadAll() {
    state.db = loadJson(FILES.db, {});
    state.premiumUsers = loadJson(FILES.premium, []);
    state.whitelist = loadJson(FILES.whitelist, {});
    state.blacklist = loadJson(FILES.blacklist, []);
    state.operationCooldowns = loadJson(FILES.opCooldowns, {});
    state.operations = loadJson(FILES.operations, { total: 0, success: 0, failed: 0, lastOp: null });
    const settings = loadJson(FILES.settings, {});
    if (settings.max_concurrent) state.MAX_CONCURRENT = settings.max_concurrent;
}

function saveDB() { fs.writeFileSync(FILES.db, JSON.stringify(state.db, null, 2), 'utf8'); }
function savePremium() { fs.writeFileSync(FILES.premium, JSON.stringify(state.premiumUsers, null, 2), 'utf8'); }
function saveWhitelist() { fs.writeFileSync(FILES.whitelist, JSON.stringify(state.whitelist, null, 2), 'utf8'); }
function saveBlacklist() { fs.writeFileSync(FILES.blacklist, JSON.stringify(state.blacklist, null, 2), 'utf8'); }
function saveOperationCooldowns() { fs.writeFileSync(FILES.opCooldowns, JSON.stringify(state.operationCooldowns, null, 2), 'utf8'); }
function saveSettings() { fs.writeFileSync(FILES.settings, JSON.stringify({ max_concurrent: state.MAX_CONCURRENT }, null, 2), 'utf8'); }
function saveOperations() { fs.writeFileSync(FILES.operations, JSON.stringify(state.operations, null, 2), 'utf8'); }

module.exports = { state, loadAll, saveDB, savePremium, saveWhitelist, saveBlacklist, saveOperationCooldowns, saveSettings, saveOperations };

