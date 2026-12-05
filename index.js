require('dotenv').config();
const { Client, GatewayIntentBits, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags } = require('discord.js');
const { exec } = require('child_process');
const util = require('util');
const fs = require('fs');
const path = require('path');
const discordJs = require('discord.js');

const { ICON, BANNER, DEV_ID, NOTIFY_CHANNEL } = require('./config');
const { state, saveBlacklist, getAllTokens, isOwner } = require('./core/storage');
const { runQuestTool, init: initQuestManager } = require('./core/runner');
const { questEmbed } = require('./core/embeds');
const activity = require('./core/activity');

const auto = require('./commands/auto');
const panel = require('./commands/panel');

const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.DirectMessages
    ]
});

let scanTimeout = null;

function scheduleNextCheck() {
    if (!state.settings.auto) return;
    if (scanTimeout) clearTimeout(scanTimeout);
    const delay = (30 + Math.floor(Math.random() * 60)) * 60 * 1000;
    scanTimeout = setTimeout(runAutoScan, delay);
}

function clearScan() {
    if (scanTimeout) { clearTimeout(scanTimeout); scanTimeout = null; }
}

async function runAutoScan() {
    if (!state.settings.auto) return;
    const tokens = getAllTokens();
    if (!tokens.length) return scheduleNextCheck();
    
    const mainGuildId = client.guilds.cache.first()?.id; 
    
    const result = await runQuestTool(tokens, mainGuildId);
    if (result.quests && result.quests.length > 0) {
        await sendQuestNotifications(result.quests);
    }
    scheduleNextCheck();
}

async function sendQuestNotifications(quests) {
    if (!NOTIFY_CHANNEL) return;
    try {
        const ch = await client.channels.fetch(NOTIFY_CHANNEL).catch(() => null);
        if (!ch) return;
        for (const q of quests.slice(0, 5)) {
            await ch.send({ embeds: [questEmbed(q)] }).catch(() => {});
        }
    } catch {}
}

global.scheduleNextCheck = scheduleNextCheck;
global.clearScan = clearScan;
global.sendQuestNotifications = sendQuestNotifications;

client.once('ready', async () => {
    console.log(`[+] Bot is online and ready.`);
    
    initQuestManager();
    
    panel.setActivityNotifier(() => activity.onCountChange());
    activity.start(client, () => panel.getActiveCount());

    try {
        await client.application.commands.create({ name: 'quests', description: 'Open your personal dashboard' });
        await client.application.commands.create({ name: 'dev', description: 'Developer panel' });
    } catch (e) {
        console.error('Failed to register slash commands:', e.message);
    }

    if (state.settings.auto) scheduleNextCheck();
});

async function runEval(message, code) {
    const start = Date.now();
    const scope = { 
        client, message, channel: message.channel, guild: message.guild, author: message.author, 
        member: message.member, fs, path, exec, discord: discordJs, require, process, Buffer, 
        console, state, getAllTokens, saveBlacklist, scheduleNextCheck, 
        clearScan, setTimeout, setInterval, clearTimeout, clearInterval 
    };
    const paramNames = Object.keys(scope);
    const paramValues = Object.values(scope);
    
    try {
        const fn = new AsyncFunction(...paramNames, code);
        let result = await fn(...paramValues);
        const time = Date.now() - start;
        if (result === undefined) result = 'undefined';
        let output = typeof result === 'string' ? result : util.inspect(result, { depth: 2, colors: false, maxArrayLength: 50, maxStringLength: 500 });
        if (output.length > 1900) output = output.slice(0, 1900) + '\n... (truncated)';
        await message.reply({ content: `**Eval** | \`${time}ms\` | \`${code.length} chars\`\n\`\`\`js\n${output}\n\`\`\``.slice(0, 1990) }).catch(() => {});
    } catch (err) {
        const time = Date.now() - start;
        const errText = `${err.name || 'Error'}: ${err.message}`;
        await message.reply({ content: `**Eval Error** | \`${time}ms\`\n\`\`\`js\n${errText.slice(0, 1900)}\n\`\`\``.slice(0, 1990) }).catch(() => {});
    }
}

client.on('messageCreate', async (message) => {
    if (message.author.bot) return;
    const content = message.content.trim();
    if (!content) return;
    
    const args = content.split(/ +/);
    const isDev = isOwner(message.author.id);

    if (!isDev) return;

    if (content.startsWith('!eval ') || content.startsWith('!e ')) {
        const code = content.slice(content.indexOf(' ') + 1).trim();
        if (!code) return message.reply('Usage: `!eval <code>`');
        return runEval(message, code);
    }

    if (content === '!auto') return auto.handleCommand(message);

    if (content.startsWith('!bl ')) {
        const t = message.mentions.users.first() || await client.users.fetch(content.split(' ')[1]).catch(() => null);
        if (!t) return message.reply('User not found.');
        if (t.id === DEV_ID) return message.reply('Cannot blacklist yourself.');
        if (!state.blacklist.includes(t.id)) { state.blacklist.push(t.id); saveBlacklist(); return message.reply(`Blacklisted ${t.tag}`); }
        return message.reply('Already blacklisted.');
    }

    if (content.startsWith('!unbl ')) {
        const t = message.mentions.users.first() || await client.users.fetch(content.split(' ')[1]).catch(() => null);
        if (!t) return message.reply('User not found.');
        if (state.blacklist.includes(t.id)) { state.blacklist = state.blacklist.filter(i => i !== t.id); saveBlacklist(); return message.reply(`Removed ${t.tag}`); }
        return message.reply('Not blacklisted.');
    }
});

client.on('interactionCreate', async (interaction) => {
    try {
        if (interaction.isChatInputCommand()) {
            if (interaction.commandName === 'quests') return panel.cmdQuests(interaction);
            
            if (interaction.commandName === 'dev') {
                if (!isOwner(interaction.user.id)) return interaction.reply({ content: 'Access denied.', flags: MessageFlags.Ephemeral });
                const tokens = getAllTokens().length;
                const active = panel.getActiveCount();
                const embed = new EmbedBuilder().setAuthor({ name: 'Y7Z | Dev', iconURL: ICON }).setTitle('Developer Panel')
                    .setDescription(`**Tokens:** \`${tokens}\`\n**Auto:** \`${state.settings.auto ? 'ON' : 'OFF'}\`\n**Active Users:** \`${active}\``)
                    .setColor(0xed4245);
                const row = new ActionRowBuilder().addComponents(
                    new ButtonBuilder().setCustomId('dev_publish').setLabel('Publish Panel Here').setStyle(ButtonStyle.Success)
                );
                return interaction.reply({ embeds: [embed], components: [row], flags: MessageFlags.Ephemeral });
            }
        }

        if (interaction.isButton()) {
            if (interaction.customId === 'dev_publish') {
                if (!isOwner(interaction.user.id)) return;
                await panel.publishPanel(interaction.channel);
                return interaction.reply({ content: 'Panel published.', flags: MessageFlags.Ephemeral });
            }
            if (interaction.customId.startsWith('panel_')) return panel.handleButton(interaction);
            if (interaction.customId.startsWith('auto_')) return auto.handleButton(interaction);
        }

        if (interaction.isModalSubmit()) {
            if (interaction.customId.startsWith('auto_modal_')) return auto.handleModal(interaction);
            if (interaction.customId.startsWith('panel_modal_')) return panel.handleModal(interaction);
        }
    } catch (err) { 
        console.error('Interaction Error:', err.message); 
    }
});

client.on('error', (e) => console.error('Client error:', e.message));
process.on('unhandledRejection', (r) => console.error('Unhandled Rejection:', r));
process.on('uncaughtException', (e) => console.error('Uncaught:', e.message));

client.login(process.env.PANEL_TOKEN);
