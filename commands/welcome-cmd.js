const { EmbedBuilder, MessageFlags } = require('discord.js');
const fs = require('fs');
const path = require('path');
const { ICON, DEV_ID } = require('../config');
const { sendWelcome } = require('../core/welcome');

const FILE = path.join(__dirname, '../data/welcome.json');

function load() { try { return JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch { return {}; } }
function save(d) { fs.writeFileSync(FILE, JSON.stringify(d, null, 2)); }

async function handleCommand(message, args) {
    if (message.author.id !== DEV_ID) return;
    const sub = args[1]?.toLowerCase();
    const data = load();

    if (sub === 'set') {
        const ch = message.mentions.channels.first() || message.guild.channels.cache.get(args[2]);
        if (!ch) return message.reply('Usage: `!welcome set #channel`');
        data.channelId = ch.id;
        save(data);
        return message.reply(`Welcome channel set to <#${ch.id}>`);
    }

    if (sub === 'off') {
        data.channelId = null;
        save(data);
        return message.reply('Welcome disabled.');
    }

    if (sub === 'test') {
        if (!data.channelId) return message.reply('Set a channel first.');
        const ch = await message.client.channels.fetch(data.channelId).catch(() => null);
        if (!ch) return message.reply('Channel not found.');
        await sendWelcome(message.member, ch);
        return message.reply('Test sent.');
    }

    if (sub === 'status') {
        return message.reply(`Welcome channel: ${data.channelId ? `<#${data.channelId}>` : 'Disabled'}`);
    }

    return message.reply('**Commands:**\n`!welcome set #channel`\n`!welcome off`\n`!welcome test`\n`!welcome status`');
}

module.exports = { handleCommand, load };
