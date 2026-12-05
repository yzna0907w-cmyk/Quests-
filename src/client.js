const { Client, GatewayIntentBits, ActivityType } = require('discord.js');
const { state } = require('./storage');

let _client = null;

function createClient() {
    _client = new Client({
        intents: [
            GatewayIntentBits.Guilds,
            GatewayIntentBits.DirectMessages,
            GatewayIntentBits.GuildMessages,
            GatewayIntentBits.MessageContent
        ]
    });
    return _client;
}

function getClient() { return _client; }

function updatePresence() {
    if (!_client || !_client.user) return;
    try {
        _client.user.setActivity(`Y7Z | ${state.activeUsers.size}/${state.MAX_CONCURRENT}`, { type: ActivityType.Watching });
    } catch (e) {}
}

module.exports = { createClient, getClient, updatePresence };
