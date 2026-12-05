const { Client } = require('discord.js-selfbot-v13');

const streams = new Map();

process.on('message', async (msg) => {
    if (msg.cmd === 'start') return start(msg.userId, msg.token, msg.channelId);
    if (msg.cmd === 'stop') return stop(msg.userId);
    if (msg.cmd === 'status') return process.send({ type: 'status', ids: Array.from(streams.keys()) });
});

async function start(userId, token, channelId) {
    if (streams.has(userId)) return process.send({ type: 'error', userId, error: 'Already connected' });
    
    const client = new Client();
    
    try {
        await client.login(token);
        const channel = client.channels.cache.get(channelId);
        
        if (!channel) throw new Error('Channel not found. Check ID.');

        console.log(`[Voice ${userId}] Joining ${channel.name}...`);

        const voiceConnection = await client.voice.joinChannel(channel, {
            selfDeaf: true,
            selfMute: true
        });

        console.log(`[Voice ${userId}] Connected (deafened & muted).`);

        streams.set(userId, { client, voiceConnection, channelId, joinedAt: Date.now() });
        
        voiceConnection.on('disconnect', () => {
            console.log(`[Voice ${userId}] Disconnected.`);
            streams.delete(userId);
            process.send({ type: 'stopped', userId });
        });
        
        voiceConnection.on('error', (err) => {
            console.error(`[Voice ${userId}] Error:`, err.message);
        });
        
        process.send({ type: 'started', userId });
        
    } catch (e) {
        try { client.destroy(); } catch {}
        console.error(`[Voice ${userId}] Failed:`, e.message);
        process.send({ type: 'error', userId, error: e.message });
    }
}

function stop(userId) {
    const s = streams.get(userId);
    if (!s) return;
    try { s.voiceConnection.destroy(); } catch {}
    try { s.client.destroy(); } catch {}
    streams.delete(userId);
    process.send({ type: 'stopped', userId });
}

process.on('exit', () => { for (const [id] of streams) stop(id); });
