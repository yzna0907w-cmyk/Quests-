const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ModalBuilder, TextInputBuilder, TextInputStyle, MessageFlags } = require('discord.js');
const fs = require('fs');
const path = require('path');
const { ICON, BANNER, DEV_ID } = require('../config');

const WL_FILE = path.join(__dirname, '../data/pin_whitelist.json');
const MAX_STREAMS = 5;

function loadWL() { try { return JSON.parse(fs.readFileSync(WL_FILE, 'utf8')); } catch { return []; } }
function saveWL(l) { fs.writeFileSync(WL_FILE, JSON.stringify(l, null, 2)); }
function isWL(id) { return id === DEV_ID || loadWL().includes(id); }

function docsEmbed() {
    return new EmbedBuilder()
        .setAuthor({ name: 'Y7Z | Documentation', iconURL: ICON })
        .setTitle('دليل البوت')
        .setDescription(
            '**البوت:** أتمتة كويستات + تثبيت حسابات في الرومات الصوتية.\n\n' +
            '**الأوامر المتاحة**\n' +
            '`-موثق` — عرض هذا الدليل\n' +
            '`-تثبيت` — تثبيت حسابك في روم صوتي (للمصرح لهم فقط)\n\n' +
            '**نظام التثبيت**\n' +
            'المصرح لهم يقدرون يدخلون حساباتهم روم صوتي معين ويظلون متصلين.\n\n' +
            '**الخصوصية**\n' +
            'التوكنات تُستخدم فقط في الذاكرة (RAM) ولا تُخزن ولا تُرسل لأي جهة.'
        )
        .setColor(0x2b2d31).setImage(BANNER)
        .setFooter({ text: '@7_6x', iconURL: ICON });
}

function pinEmbed(userId, isActive) {
    return new EmbedBuilder()
        .setAuthor({ name: 'Y7Z | Pin Panel', iconURL: ICON })
        .setTitle('لوحة التثبيت')
        .setDescription(
            `**حسابك:** <@${userId}>\n` +
            `**الحالة:** ${isActive ? 'متصل حالياً' : 'غير متصل'}\n\n` +
            'اضغط الزر أدناه لتثبيت حسابك في روم صوتي (بدون شير).'
        )
        .setColor(isActive ? 0x57f287 : 0x5865f2)
        .setFooter({ text: 'Access granted', iconURL: ICON });
}

function pinButtons(userId, isActive) {
    return [new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(`pin_open_${userId}`).setLabel(isActive ? 'تحديث الاتصال' : 'تثبيت الحساب').setStyle(ButtonStyle.Success),
        new ButtonBuilder().setCustomId(`pin_stop_${userId}`).setLabel('إلغاء التثبيت').setStyle(ButtonStyle.Danger).setDisabled(!isActive)
    )];
}

async function handleDocs(message) {
    await message.reply({ embeds: [docsEmbed()] });
}

async function handlePin(message) {
    if (!isWL(message.author.id)) {
        const m = await message.reply({ content: 'Access denied. You are not whitelisted.' });
        return setTimeout(() => m.delete().catch(() => {}), 5000);
    }
    const sm = require('../core/streamManager');
    await message.reply({ embeds: [pinEmbed(message.author.id, sm.isActive(message.author.id))], components: pinButtons(message.author.id, sm.isActive(message.author.id)), flags: MessageFlags.Ephemeral });
}

async function handleButton(interaction) {
    const userId = interaction.customId.split('_')[2];
    if (interaction.user.id !== userId) return interaction.reply({ content: 'Not your button.', flags: MessageFlags.Ephemeral });
    if (!isWL(userId)) return interaction.reply({ content: 'Access denied.', flags: MessageFlags.Ephemeral });

    const sm = require('../core/streamManager');

    if (interaction.customId.startsWith('pin_open_')) {
        if (sm.getAll().length >= MAX_STREAMS && !sm.isActive(userId)) {
            return interaction.reply({ content: `System full (${MAX_STREAMS}/${MAX_STREAMS}). Try again later.`, flags: MessageFlags.Ephemeral });
        }
        const modal = new ModalBuilder().setCustomId(`pin_modal_${userId}`).setTitle('تثبيت الحساب');
        modal.addComponents(
            new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('in_channel').setLabel('ايدي الروم الصوتي').setStyle(TextInputStyle.Short).setRequired(true)),
            new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('in_token').setLabel('توكن الحساب (User Token)').setStyle(TextInputStyle.Short).setRequired(true))
        );
        return interaction.showModal(modal);
    }

    if (interaction.customId.startsWith('pin_stop_')) {
        sm.stop(userId);
        return interaction.update({ embeds: [pinEmbed(userId, false)], components: pinButtons(userId, false) });
    }
}

async function handleModal(interaction) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const userId = interaction.user.id;
    if (!isWL(userId)) return interaction.editReply({ content: 'Access denied.' });

    const channelId = interaction.fields.getTextInputValue('in_channel').trim();
    const token = interaction.fields.getTextInputValue('in_token').trim();

    if (!/^\d{15,25}$/.test(channelId)) return interaction.editReply({ content: 'Invalid channel ID format.' });
    if (token.length < 40) return interaction.editReply({ content: 'Invalid token.' });

    const sm = require('../core/streamManager');
    await interaction.editReply({ content: 'Connecting to voice... Please wait.' });
    
    sm.start(userId, token, channelId);

    setTimeout(async () => {
        const active = sm.isActive(userId);
        if (active) {
            await interaction.editReply({ content: 'Connected successfully (deafened & muted).', embeds: [pinEmbed(userId, true)], components: pinButtons(userId, true) }).catch(() => {});
        } else {
            await interaction.editReply({ content: 'Failed to connect. Check channel ID, permissions, or token.' }).catch(() => {});
        }
    }, 5000);
}

function devHandle(message, args) {
    const sub = args[1]?.toLowerCase();
    if (sub === 'add') {
        const id = args[2]?.replace(/[<@!>]/g, '');
        if (!id) return message.reply('Usage: `!pin add <user_id>`');
        const wl = loadWL();
        if (!wl.includes(id)) { wl.push(id); saveWL(wl); return message.reply(`Added ${id}`); }
        return message.reply('Already whitelisted.');
    }
    if (sub === 'remove') {
        const id = args[2]?.replace(/[<@!>]/g, '');
        if (!id) return message.reply('Usage: `!pin remove <user_id>`');
        const wl = loadWL().filter(x => x !== id);
        saveWL(wl);
        return message.reply(`Removed ${id}`);
    }
    if (sub === 'list') {
        const wl = loadWL();
        if (!wl.length) return message.reply('No whitelisted users.');
        return message.reply(`**Whitelisted (${wl.length}):**\n${wl.map((x, i) => `${i + 1}. <@${x}>`).join('\n')}`);
    }
    if (sub === 'active') {
        const sm = require('../core/streamManager');
        const active = sm.getAll();
        if (!active.length) return message.reply('No active connections.');
        return message.reply(`**Active (${active.length}/${MAX_STREAMS}):**\n${active.map((a, i) => `${i + 1}. <@${a.id}>`).join('\n')}`);
    }
    return message.reply('**Commands:**\n`!pin add <id>`\n`!pin remove <id>`\n`!pin list`\n`!pin active`');
}

module.exports = { handleDocs, handlePin, handleButton, handleModal, devHandle, MAX_STREAMS };
