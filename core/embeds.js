const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { ICON, BANNER, NOTIFY_CHANNEL } = require('../config');

function autoEmbed() {
    const { state } = require('./storage');
    const tokens = require('./storage').getAllTokens();
    return new EmbedBuilder()
        .setAuthor({ name: 'Y7Z | Auto Quest System', iconURL: ICON })
        .setTitle('Panel')
        .setDescription(
            `**Auto Status:** \`${state.settings.auto ? 'ENABLED' : 'DISABLED'}\`\n` +
            `**Saved Tokens:** \`${tokens.length}\`\n` +
            `**Notify Channel:** ${NOTIFY_CHANNEL ? `<#${NOTIFY_CHANNEL}>` : '`Not set`'}\n` +
            `**Concurrent Limit:** \`${state.settings.limit}\`\n` +
            `**Blacklisted:** \`${state.blacklist.length}\``
        )
        .setColor(0x2b2d31)
        .setImage(BANNER)
        .setFooter({ text: 'Owner only access', iconURL: ICON })
        .setTimestamp();
}

function autoButtons() {
    return [
        new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('auto_add').setLabel('Add Token').setStyle(ButtonStyle.Success),
            new ButtonBuilder().setCustomId('auto_list').setLabel('List Tokens').setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId('auto_remove').setLabel('Remove Token').setStyle(ButtonStyle.Danger)
        ),
        new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('auto_toggle').setLabel('Toggle Auto').setStyle(ButtonStyle.Primary),
            new ButtonBuilder().setCustomId('auto_run').setLabel('Run Now').setStyle(ButtonStyle.Primary),
            new ButtonBuilder().setCustomId('auto_clear').setLabel('Clear All').setStyle(ButtonStyle.Danger)
        )
    ];
}

function questEmbed(quest) {
    const embed = new EmbedBuilder()
        .setAuthor({ name: 'New Quest Detected', iconURL: ICON })
        .setTitle(quest.name || 'Quest')
        .setDescription(`**Reward:** ${quest.reward || 'Unknown'}\n**Status:** Auto-completed by bot.`)
        .setColor(0x57f287)
        .setFooter({ text: 'Y7Z Quests', iconURL: ICON })
        .setTimestamp();
    if (quest.image && typeof quest.image === 'string' && quest.image.startsWith('http')) {
        embed.setImage(quest.image);
    }
    return embed;
}

module.exports = { autoEmbed, autoButtons, questEmbed };
