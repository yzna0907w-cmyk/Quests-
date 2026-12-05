const { spawn } = require('child_process');
const path = require('path');

let child = null;
const status = new Map();

function init() {
    child = spawn('node', [path.join(__dirname, '../stream-runner.js')], { stdio: ['pipe', 'pipe', 'pipe', 'ipc'] });
    child.on('message', (msg) => {
        if (msg.type === 'started') status.set(msg.userId, { state: 'streaming', since: Date.now() });
        if (msg.type === 'stopped') status.delete(msg.userId);
        if (msg.type === 'error') console.error(`[Stream ${msg.userId}]`, msg.error);
    });
    child.stdout.on('data', d => { const t = d.toString().trim(); if (t) console.log('[StreamRunner]', t); });
    child.stderr.on('data', d => { const t = d.toString().trim(); if (t) console.error('[StreamRunner ERR]', t); });
    child.on('exit', () => { console.log('[StreamRunner] exited, restarting...'); setTimeout(init, 3000); });
}

function start(userId, token, channelId) { if (!child) return false; child.send({ cmd: 'start', userId, token, channelId }); return true; }
function stop(userId) { if (!child) return; child.send({ cmd: 'stop', userId }); }
function isActive(userId) { return status.has(userId); }
function getAll() { return Array.from(status.entries()).map(([id, s]) => ({ id, ...s })); }

module.exports = { init, start, stop, isActive, getAll };
