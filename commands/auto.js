const { MessageFlags, ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder } = require('discord.js');
const { autoEmbed, autoButtons } = require('../core/embeds');
const { isOwner, getUser, getAllTokens, state, saveUsers, saveSettings } = require('../core/storage');
const { runQuestTool } = require('../core/runner');

async function handleCommand(message) {
    if (!isOwner(message.author.id)) return;
    await message.reply({ embeds: [autoEmbed()], components: autoButtons() });
}

async function handleButton(interaction) {
    if (!isOwner(interaction.user.id)) {
        return interaction.reply({ content: 'Access denied. Owner only.', flags: MessageFlags.Ephemeral });
    }

    const id = interaction.customId;

    if (id === 'auto_add') {
        const modal = new ModalBuilder().setCustomId('auto_modal_add').setTitle('Add Token');
        modal.addComponents(new ActionRowBuilder().addComponents(
            new TextInputBuilder().setCustomId('in_token').setLabel('Discord User Token').setStyle(TextInputStyle.Short).setRequired(true)
        ));
        return interaction.showModal(modal);
    }

    if (id === 'auto_list') {
        const tokens = getAllTokens();
        if (!tokens.length) return interaction.reply({ content: 'No tokens saved.', flags: MessageFlags.Ephemeral });
        const list = tokens.map((t, i) => `\`${i + 1}.\` ${t.slice(0, 8)}...${t.slice(-4)}`).join('\n');
        return interaction.reply({ content: `**Saved Tokens (${tokens.length}):**\n${list}`.slice(0, 1900), flags: MessageFlags.Ephemeral });
    }

    if (id === 'auto_remove') {
        const tokens = getAllTokens();
        if (!tokens.length) return interaction.reply({ content: 'No tokens to remove.', flags: MessageFlags.Ephemeral });
        const modal = new ModalBuilder().setCustomId('auto_modal_remove').setTitle('Remove Token');
        modal.addComponents(new ActionRowBuilder().addComponents(
            new TextInputBuilder().setCustomId('in_index').setLabel(`Index (1 to ${tokens.length})`).setStyle(TextInputStyle.Short).setRequired(true)
        ));
        return interaction.showModal(modal);
    }

    if (id === 'auto_toggle') {
        state.settings.auto = !state.settings.auto;
        saveSettings();
        if (state.settings.auto && global.scheduleNextCheck) global.scheduleNextCheck();
        else if (!state.settings.auto && global.clearScan) global.clearScan();
        return interaction.update({ embeds: [autoEmbed()], components: autoButtons() });
    }

    if (id === 'auto_run') {
        const tokens = getAllTokens();
        if (!tokens.length) return interaction.reply({ content: 'No tokens saved.', flags: MessageFlags.Ephemeral });
        await interaction.reply({ content: `Scanning ${tokens.length} token(s)...`, flags: MessageFlags.Ephemeral });
        const result = await runQuestTool(tokens);
        if (result.quests && result.quests.length > 0 && global.sendQuestNotifications) {
            await global.sendQuestNotifications(result.quests);
        }
        return;
    }

    if (id === 'auto_clear') {
        getUser(require('../config').DEV_ID).token = '';
        saveUsers();
        return interaction.update({ embeds: [autoEmbed()], components: autoButtons() });
    }
}

async function handleModal(interaction) {
    if (!isOwner(interaction.user.id)) {
        return interaction.reply({ content: 'Access denied. Owner only.', flags: MessageFlags.Ephemeral });
    }

    const id = interaction.customId;

    if (id === 'auto_modal_add') {
        const token = interaction.fields.getTextInputValue('in_token').trim();
        if (token.length < 20) return interaction.reply({ content: 'Invalid token.', flags: MessageFlags.Ephemeral });
        const { DEV_ID } = require('../config');
        const u = getUser(DEV_ID);
        const current = u.token ? u.token.split('\n').filter(t => t.length > 20) : [];
        if (current.includes(token)) return interaction.reply({ content: 'Token already exists.', flags: MessageFlags.Ephemeral });
        current.push(token);
        u.token = current.join('\n');
        saveUsers();
        return interaction.reply({ content: `Token added. Total: ${current.length}`, flags: MessageFlags.Ephemeral });
    }

    if (id === 'auto_modal_remove') {
        const index = parseInt(interaction.fields.getTextInputValue('in_index')) - 1;
        const { DEV_ID } = require('../config');
        const u = getUser(DEV_ID);
        const current = u.token ? u.token.split('\n').filter(t => t.length > 20) : [];
        if (isNaN(index) || index < 0 || index >= current.length) return interaction.reply({ content: 'Invalid index.', flags: MessageFlags.Ephemeral });
        current.splice(index, 1);
        u.token = current.join('\n');
        saveUsers();
        return interaction.reply({ content: `Token removed. Remaining: ${current.length}`, flags: MessageFlags.Ephemeral });
    }
}

module.exports = { handleCommand, handleButton, handleModal };
