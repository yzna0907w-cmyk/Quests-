const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ModalBuilder, TextInputBuilder, TextInputStyle, MessageFlags } = require('discord.js');
const { ICON, BANNER } = require('../config');
const { getUser, saveUsers } = require('../core/storage');
const { runQuestTool } = require('../core/runner');

const sessions = new Map();
let activityNotifier = null;

function setActivityNotifier(fn) { activityNotifier = fn; }

function getSession(uid) {
    if (!sessions.has(uid)) sessions.set(uid, { running: false, log: '' });
    return sessions.get(uid);
}

function getActiveCount() {
    let count = 0;
    for (const s of sessions.values()) if (s.running) count++;
    return count;
}

function notifyCountChange() {
    if (activityNotifier) activityNotifier();
}

function publicEmbed() {
    return new EmbedBuilder()
        .setAuthor({ name: 'Y7Z | Quest Automation', iconURL: ICON })
        .setTitle('Automated Quest Completion')
        .setDescription(
            '**Fast • Secure • Encrypted**\n\n' +
            'Complete Discord quests automatically in seconds.\n\n' +
            '**How to start**\n' +
            'Click the button below, paste your token, and you are done.\n\n' +
            '**Privacy**\n' +
            'Tokens are used in memory only. Nothing is saved.\n\n' +
            '**Limit**\n' +
            'One account per session.'
        )
        .setColor(0x5865f2).setImage(BANNER)
        .setFooter({ text: 'Y7Z System • Developed by @7_6x', iconURL: ICON }).setTimestamp();
}

function publicButtons() {
    return [new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('panel_open').setLabel('Open Dashboard').setStyle(ButtonStyle.Primary)
    )];
}

function dashboardEmbed(uid) {
    const s = getSession(uid);
    const user = getUser(uid);
    const notify = user.notify ? 'On' : 'Off';
    const color = s.running ? 0xfee75c : 0x57f287;

    const embed = new EmbedBuilder()
        .setAuthor({ name: 'Y7Z | Dashboard', iconURL: ICON })
        .setTitle('Your Panel')
        .setColor(color)
        .addFields(
            { name: 'Status', value: s.running ? '`Processing...`' : '`Ready`', inline: true },
            { name: 'Notifications', value: `\`${notify}\``, inline: true }
        );

    if (s.log) embed.addFields({ name: 'Output', value: '```\n' + s.log.slice(-280) + '\n```' });
    else embed.setDescription('Click **Start** and paste your token to begin.');

    return embed.setFooter({ text: 'One account per session', iconURL: ICON }).setTimestamp();
}

function dashboardButtons(uid) {
    const s = getSession(uid);
    const user = getUser(uid);
    return [new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('panel_start_' + uid).setLabel(s.running ? 'Processing...' : 'Start Now').setStyle(ButtonStyle.Success).setDisabled(s.running),
        new ButtonBuilder().setCustomId('panel_notify_' + uid).setLabel('Notifications: ' + (user.notify ? 'On' : 'Off')).setStyle(user.notify ? ButtonStyle.Primary : ButtonStyle.Secondary)
    )];
}

async function cmdQuests(interaction) {
    await interaction.reply({
        embeds: [dashboardEmbed(interaction.user.id)],
        components: dashboardButtons(interaction.user.id),
        flags: MessageFlags.Ephemeral
    });
}

async function publishPanel(channel) {
    await channel.send({ embeds: [publicEmbed()], components: publicButtons() });
}

async function handleButton(interaction) {
    const id = interaction.customId;

    if (id === 'panel_open') {
        return interaction.reply({
            embeds: [dashboardEmbed(interaction.user.id)],
            components: dashboardButtons(interaction.user.id),
            flags: MessageFlags.Ephemeral
        });
    }

    if (id.startsWith('panel_start_')) {
        const uid = id.split('_')[2];
        if (uid !== interaction.user.id) return interaction.reply({ content: 'Not your button.', flags: MessageFlags.Ephemeral });
        const s = getSession(uid);
        if (s.running) return interaction.reply({ content: 'Already processing.', flags: MessageFlags.Ephemeral });

        const modal = new ModalBuilder().setCustomId('panel_modal_' + uid).setTitle('Enter Token');
        modal.addComponents(new ActionRowBuilder().addComponents(
            new TextInputBuilder().setCustomId('in_token').setLabel('Discord Token (One account only)').setStyle(TextInputStyle.Short).setRequired(true)
        ));
        return interaction.showModal(modal);
    }

    if (id.startsWith('panel_notify_')) {
        const uid = id.split('_')[2];
        if (uid !== interaction.user.id) return interaction.reply({ content: 'Not your button.', flags: MessageFlags.Ephemeral });
        const user = getUser(uid);
        user.notify = !user.notify;
        saveUsers();
        return interaction.update({ embeds: [dashboardEmbed(uid)], components: dashboardButtons(uid) });
    }
}

async function handleModal(interaction) {
    // 🔥 1. الرد الفوري عشان نمنع خطأ Unknown interaction
    await interaction.deferUpdate();

    const uid = interaction.user.id;
    const raw = interaction.fields.getTextInputValue('in_token');
    const tokens = raw.split(/[\n\s]+/).map(t => t.trim()).filter(t => t.length > 20);

    if (!tokens.length) {
        return interaction.followUp({ content: 'No valid token found.', flags: MessageFlags.Ephemeral });
    }

    // 🔥 2. سحب التوكن الأول فقط
    const singleToken = tokens[0];
    let warningMsg = null;
    
    if (tokens.length > 1) {
        warningMsg = 'You entered multiple tokens. Processing only **ONE** account per session.';
    }

    const s = getSession(uid);
    if (s.running) {
        return interaction.followUp({ content: 'Already processing.', flags: MessageFlags.Ephemeral });
    }

    s.running = true;
    s.log = 'Starting 1 account...';
    notifyCountChange();

    await interaction.editReply({ embeds: [dashboardEmbed(uid)], components: dashboardButtons(uid) });

    // إرسال التنبيه لو حط أكثر من توكن
    if (warningMsg) {
        await interaction.followUp({ content: warningMsg, flags: MessageFlags.Ephemeral });
    }

    const interval = setInterval(() => {
        interaction.editReply({ embeds: [dashboardEmbed(uid)], components: dashboardButtons(uid) }).catch(() => {});
    }, 4000);

    // تمرير توكن واحد فقط للأداة
    const result = await runQuestTool([singleToken]);

    clearInterval(interval);
    s.running = false;
    notifyCountChange();

    s.log = (result.quests && result.quests.length > 0)
        ? 'Completed ' + result.quests.length + ' quest(s)'
        : (result.lastLog || 'No new quests found');

    await interaction.editReply({ embeds: [dashboardEmbed(uid)], components: dashboardButtons(uid) }).catch(() => {});

    const user = getUser(uid);
    if (user.notify) {
        try {
            const u = await interaction.client.users.fetch(uid);
            await u.send({
                embeds: [new EmbedBuilder()
                    .setAuthor({ name: 'Y7Z | Complete', iconURL: ICON })
                    .setTitle('Processing Finished')
                    .setDescription(s.log)
                    .setColor(0x57f287).setImage(BANNER)
                    .setFooter({ text: '@7_6x', iconURL: ICON }).setTimestamp()]
            }).catch(() => {});
        } catch {}
    }
}

module.exports = { cmdQuests, handleButton, handleModal, publishPanel, getActiveCount, setActivityNotifier };
