const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const { QUEST_PATH } = require('../config');

let worker = null;
let queue = [];
let isProcessingBatch = false;
let requestCounter = 0;
const pendingRequests = new Map();

function init() {
    if (worker) return;
    
    const tsxPath = path.join(QUEST_PATH, 'node_modules', 'tsx', 'dist', 'cli.mjs');
    const cmd = fs.existsSync(tsxPath) ? 'node' : 'npx';
    const args = fs.existsSync(tsxPath) ? [tsxPath, 'quest-worker.ts'] : ['tsx', 'quest-worker.ts'];
    
    worker = spawn(cmd, args, { cwd: QUEST_PATH, stdio: ['ignore', 'pipe', 'pipe', 'ipc'] });
    
    // تم إخفاء اللوقز العادية عشان نظافة الكونسول
    // worker.stdout.on('data', (d) => console.log(`[Quest Worker] ${d.toString().trim()}`));
    
    // نطبع الأخطاء فقط
    worker.stderr.on('data', (d) => console.error(`[Quest Worker ERR] ${d.toString().trim()}`));
    
    worker.on('message', (msg) => {
        if (msg.cmd === 'batch_done') {
            msg.results.forEach((res) => {
                if (pendingRequests.has(res.requestId)) {
                    const resolve = pendingRequests.get(res.requestId);
                    pendingRequests.delete(res.requestId);
                    resolve(res);
                }
            });
            
            isProcessingBatch = false;
            processQueue();
        }
    });
    
    worker.on('exit', () => {
        console.error(`[QuestManager] Worker crashed. Restarting...`);
        worker = null;
        isProcessingBatch = false;
        for (const [id, resolve] of pendingRequests.entries()) {
            resolve({ success: false, error: 'Worker crashed', quests: 0 });
        }
        pendingRequests.clear();
        setTimeout(init, 3000);
    });
}

function runQuestTool(tokens, guildId) {
    init();
    return new Promise((resolve) => {
        const id = ++requestCounter;
        queue.push({ id, token: tokens[0], guildId, resolve });
        processQueue();
    });
}

function processQueue() {
    if (isProcessingBatch || queue.length === 0 || !worker) return;
    
    isProcessingBatch = true;
    const batch = queue.splice(0, 5);
    
    batch.forEach(item => pendingRequests.set(item.id, item.resolve));
    worker.send({ cmd: 'run', guildId: batch[0].guildId, batch });
}

module.exports = { init, runQuestTool };
