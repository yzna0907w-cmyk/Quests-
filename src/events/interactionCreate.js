const {
    EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle,
    ModalBuilder, TextInputBuilder, TextInputStyle,
    MessageFlags, StringSelectMenuBuilder
} = require('discord.js');

const { state, saveDB, savePremium, saveWhitelist, saveSettings, saveOperationCooldowns } = require('../storage');
const { buildMainEmbed, buildControlEmbed, buildControlComponents, buildDevEmbed, buildDevComponents } = require('../ui');
const { isDev, isBlacklisted, isAdmin, isWhitelisted, checkClickCooldown } = require('../security');
const { startQuestProcess } = require('../handlers/questProcess');
const { buildStatsEmbed, buildStatsComponents } = require('../handlers/statsHandler');
const { auditLog } = require('../utils');
const { updatePresence } = require('../client');
const { COLORS, EMOJI } = require('../theme');

async function handleInteraction(client, interaction) {
    try {
        if (isBlacklisted(interaction.user.id)) {
            return interaction.reply({ content: `${EMOJI.BLOCKED} أنت محظور من استخدام هذا البوت نهائياً.`, flags: MessageFlags.Ephemeral }).catch(() => {});
        }

        if (interaction.isButton() && interaction.customId === 'btn_start') {
            const waitMsg = checkClickCooldown(interaction.user.id);
            if (waitMsg) return interaction.reply({ content: `${EMOJI.WAITING} الرجاء الانتظار ${waitMsg} قبل المحاولة مرة أخرى.`, flags: MessageFlags.Ephemeral }).catch(() => {});
        }

        if (interaction.isChatInputCommand()) {
            if (interaction.commandName === 'quests') return handleQuestsCommand(client, interaction);
            if (interaction.commandName === 'dev') return handleDevCommand(client, interaction);
            if (interaction.commandName === 'stats') return handleStatsCommand(client, interaction);
            return;
        }

        if (interaction.isButton()) {
            const id = interaction.customId;

            if (id.startsWith('btn_dev_') || [
                'btn_add_premium', 'btn_remove_premium', 'btn_clear_queue',
                'btn_change_limit', 'btn_manage_whitelist', 'btn_reset_cooldowns',
                'btn_clear_queue_yes', 'btn_reset_cooldowns_yes', 'btn_clear_queue_no', 'btn_reset_cooldowns_no'
            ].includes(id)) {
                if (!isDev(interaction.user.id)) {
                    auditLog('DEV_ACCESS_DENIED', interaction.user.id, `Button: ${id}`);
                    return interaction.reply({ content: 'هذا الإجراء للمطور فقط.', flags: MessageFlags.Ephemeral }).catch(() => {});
                }
            }

            if (id === 'btn_open_panel') {
                return interaction.reply({
                    embeds: [buildControlEmbed(interaction.user.id, `${EMOJI.READY} جاهز للبدء`, '', COLORS.SECONDARY)],
                    components: buildControlComponents(interaction.user.id),
                    flags: MessageFlags.Ephemeral
                }).catch(() => {});
            }

            if (id === 'btn_stats_refresh') {
                return interaction.update({ embeds: [buildStatsEmbed(client)], components: buildStatsComponents() }).catch(() => {});
            }

            if (id === 'btn_refresh_panel') {
                const userId = interaction.user.id;
                const isRunning = state.activeUsers.has(userId);
                const status = isRunning ? 'جاري سحب الكويستات...' : `${EMOJI.READY} جاهز للبدء`;
                return interaction.update({
                    embeds: [buildControlEmbed(userId, status, '', COLORS.SECONDARY, isRunning)],
                    components: buildControlComponents(userId, isRunning)
                }).catch(() => {});
            }

            if (id === 'btn_cancel_operation') {
                const userId = interaction.user.id;
                const child = state.activeProcesses.get(userId);
                if (!child) return interaction.reply({ content: `⚠️ لا توجد عملية جارية.`, flags: MessageFlags.Ephemeral }).catch(() => {});
                auditLog('OP_CANCEL', userId, 'User cancelled');
                try { child.kill('SIGTERM'); } catch (e) {}
                return interaction.reply({ content: `${EMOJI.CANCEL} تم إرسال إشارة الإلغاء. جاري الإيقاف...`, flags: MessageFlags.Ephemeral }).catch(() => {});
            }

            if (id === 'btn_start') return handleStartButton(interaction);
            if (id === 'btn_save') return handleSaveButton(interaction);
            if (id === 'btn_notify') return handleNotifyButton(interaction);

            if (id === 'btn_clear_queue') {
                return interaction.reply({
                    content: `⚠️ أنت على وشك **تفريغ الطابور** بالكامل. هل أنت متأكد؟`,
                    components: [new ActionRowBuilder().addComponents(
                        new ButtonBuilder().setCustomId('btn_clear_queue_yes').setLabel(`${EMOJI.CONFIRM} نعم، متأكد`).setStyle(ButtonStyle.Danger),
                        new ButtonBuilder().setCustomId('btn_clear_queue_no').setLabel(`${EMOJI.ERROR} إلغاء`).setStyle(ButtonStyle.Secondary)
                    )],
                    flags: MessageFlags.Ephemeral
                }).catch(() => {});
            }
            if (id === 'btn_clear_queue_yes') {
                const count = state.queueList.length;
                state.queueList.length = 0;
                auditLog('DEV_CLEAR_QUEUE', interaction.user.id, `Cleared ${count}`);
                return interaction.update({ content: `${EMOJI.SUCCESS} تم تفريغ الطابور بنجاح. (${count} شخص)`, components: [] }).catch(() => {});
            }
            if (id === 'btn_clear_queue_no') return interaction.update({ content: `${EMOJI.ERROR} تم الإلغاء.`, components: [] }).catch(() => {});

            if (id === 'btn_reset_cooldowns') {
                return interaction.reply({
                    content: `⚠️ أنت على وشك **تصفير الكول داون لجميع المستخدمين**. متأكد؟`,
                    components: [new ActionRowBuilder().addComponents(
                        new ButtonBuilder().setCustomId('btn_reset_cooldowns_yes').setLabel(`${EMOJI.CONFIRM} نعم، متأكد`).setStyle(ButtonStyle.Danger),
                        new ButtonBuilder().setCustomId('btn_reset_cooldowns_no').setLabel(`${EMOJI.ERROR} إلغاء`).setStyle(ButtonStyle.Secondary)
                    )],
                    flags: MessageFlags.Ephemeral
                }).catch(() => {});
            }
            if (id === 'btn_reset_cooldowns_yes') {
                state.operationCooldowns = {};
                saveOperationCooldowns();
                auditLog('DEV_RESET_COOLDOWNS', interaction.user.id, 'All users');
                return interaction.update({ content: `${EMOJI.SUCCESS} تم تصفير الكول داون.`, components: [] }).catch(() => {});
            }
            if (id === 'btn_reset_cooldowns_no') return interaction.update({ content: `${EMOJI.ERROR} تم الإلغاء.`, components: [] }).catch(() => {});

            if (id === 'btn_change_limit') {
                const modal = new ModalBuilder().setCustomId('modal_dev_limit').setTitle('تغيير الحد الأقصى');
                modal.addComponents(new ActionRowBuilder().addComponents(
                    new TextInputBuilder().setCustomId('new_limit').setLabel('الرقم الجديد (1-50)').setStyle(TextInputStyle.Short).setRequired(true)
                ));
                return interaction.showModal(modal).catch(() => {});
            }

            if (id === 'btn_manage_whitelist') {
                const guilds = client.guilds.cache.first(25);
                if (guilds.length === 0) return interaction.reply({ content: 'البوت ليس في أي سيرفر.', flags: MessageFlags.Ephemeral }).catch(() => {});
                const selectMenu = new StringSelectMenuBuilder().setCustomId('select_whitelist_guild').setPlaceholder('اختر السيرفر').addOptions(guilds.map(g => ({ label: g.name, value: g.id })));
                return interaction.reply({ content: 'اختر السيرفر:', components: [new ActionRowBuilder().addComponents(selectMenu)], flags: MessageFlags.Ephemeral }).catch(() => {});
            }

            if (id === 'btn_add_premium' || id === 'btn_remove_premium') {
                const action = id === 'btn_add_premium' ? 'add' : 'remove';
                const modal = new ModalBuilder().setCustomId(`modal_dev_${action}`).setTitle(action === 'add' ? 'إضافة بريميوم' : 'إزالة بريميوم');
                modal.addComponents(new ActionRowBuilder().addComponents(
                    new TextInputBuilder().setCustomId('user_id').setLabel('ايدي المستخدم').setStyle(TextInputStyle.Short).setRequired(true)
                ));
                return interaction.showModal(modal).catch(() => {});
            }

            return;
        }

        if (interaction.isStringSelectMenu() && interaction.customId === 'select_whitelist_guild') {
            if (!isDev(interaction.user.id)) return interaction.reply({ content: 'هذا الإجراء للمطور فقط.', flags: MessageFlags.Ephemeral }).catch(() => {});
            const guildId = interaction.values[0];
            const modal = new ModalBuilder().setCustomId(`modal_whitelist_${guildId}`).setTitle('منح صلاحية إرسال اللوحة');
            modal.addComponents(new ActionRowBuilder().addComponents(
                new TextInputBuilder().setCustomId('user_id').setLabel('ايدي المستخدم').setStyle(TextInputStyle.Short).setRequired(true)
            ));
            return interaction.showModal(modal).catch(() => {});
        }

        if (interaction.isModalSubmit()) {
            const id = interaction.customId;
            const userId = interaction.user.id;

            if (id === 'modal_token') {
                const token = interaction.fields.getTextInputValue('in_token');
                await interaction.deferReply({ flags: MessageFlags.Ephemeral }).catch(() => {});
                try {
                    return await startQuestProcess(interaction, token);
                } catch (err) {
                    console.error('[-] startQuestProcess Error:', err.message);
                    return interaction.editReply({ embeds: [buildControlEmbed(userId, `${EMOJI.ERROR} فشلت العملية.`, err.message.slice(0, 200), COLORS.DANGER)] }).catch(() => {});
                }
            }

            if (id === 'modal_save') {
                const token = interaction.fields.getTextInputValue('in_save_token');
                if (!state.db[userId]) state.db[userId] = {};
                state.db[userId].token = token;
                state.db[userId].notify = state.db[userId].notify || false;
                saveDB();
                return interaction.reply({ embeds: [new EmbedBuilder().setDescription(`${EMOJI.SUCCESS} تم حفظ التوكن بنجاح.`).setColor(COLORS.SUCCESS)], flags: MessageFlags.Ephemeral }).catch(() => {});
            }

            if (id === 'modal_dev_limit' || id.startsWith('modal_dev_') || id.startsWith('modal_whitelist_')) {
                if (!isDev(userId)) {
                    auditLog('DEV_ACCESS_DENIED_MODAL', userId, id);
                    return interaction.reply({ content: 'هذا الإجراء للمطور فقط.', flags: MessageFlags.Ephemeral }).catch(() => {});
                }
            }

            if (id === 'modal_dev_limit') {
                const newLimit = parseInt(interaction.fields.getTextInputValue('new_limit'));
                if (isNaN(newLimit) || newLimit < 1 || newLimit > 50) return interaction.reply({ content: 'يرجى إدخال رقم بين 1 و 50.', flags: MessageFlags.Ephemeral }).catch(() => {});
                const old = state.MAX_CONCURRENT;
                state.MAX_CONCURRENT = newLimit;
                saveSettings();
                updatePresence();
                auditLog('DEV_CHANGE_LIMIT', userId, `${old} -> ${newLimit}`);
                return interaction.reply({ content: `${EMOJI.SUCCESS} تم تغيير الحد الأقصى إلى ${state.MAX_CONCURRENT}.`, flags: MessageFlags.Ephemeral }).catch(() => {});
            }

            if (id.startsWith('modal_whitelist_')) {
                const guildId = id.split('_')[2];
                const targetId = interaction.fields.getTextInputValue('user_id').trim();
                if (!state.whitelist[guildId]) state.whitelist[guildId] = [];
                if (!state.whitelist[guildId].includes(targetId)) {
                    state.whitelist[guildId].push(targetId);
                    saveWhitelist();
                    auditLog('DEV_WHITELIST_ADD', userId, `Guild: ${guildId} | User: ${targetId}`);
                    return interaction.reply({ content: `${EMOJI.SUCCESS} تم منح <@${targetId}> صلاحية الإرسال.`, flags: MessageFlags.Ephemeral }).catch(() => {});
                }
                return interaction.reply({ content: 'المستخدم يملك الصلاحية مسبقاً.', flags: MessageFlags.Ephemeral }).catch(() => {});
            }

            if (id.startsWith('modal_dev_')) {
                const action = id.split('_')[2];
                const targetId = interaction.fields.getTextInputValue('user_id').trim();
                if (action === 'add' && !state.premiumUsers.includes(targetId)) {
                    state.premiumUsers.push(targetId);
                    savePremium();
                    auditLog('DEV_PREMIUM_ADD', userId, targetId);
                    return interaction.reply({ content: `${EMOJI.SUCCESS} تم إضافة <@${targetId}> للبريميوم.`, flags: MessageFlags.Ephemeral }).catch(() => {});
                } else if (action === 'remove') {
                    state.premiumUsers = state.premiumUsers.filter(id => id !== targetId);
                    savePremium();
                    auditLog('DEV_PREMIUM_REMOVE', userId, targetId);
                    return interaction.reply({ content: `${EMOJI.SUCCESS} تم إزالة <@${targetId}> من البريميوم.`, flags: MessageFlags.Ephemeral }).catch(() => {});
                }
            }
        }
    } catch (err) {
        console.error('[-] Interaction Error:', err.message);
    }
}

async function handleQuestsCommand(client, interaction) {
    const userId = interaction.user.id;
    if (!isDev(userId) && !isAdmin(interaction.memberPermissions) && !isWhitelisted(interaction.guild?.id, userId)) {
        return interaction.reply({ content: 'ليس لديك صلاحية لإرسال اللوحة في هذا السيرفر.', flags: MessageFlags.Ephemeral }).catch(() => {});
    }
    await interaction.channel.send({
        embeds: [buildMainEmbed()],
        components: [new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('btn_open_panel').setLabel(`${EMOJI.SPARKLE} الدخول إلى لوحة التحكم`).setStyle(ButtonStyle.Primary)
        )]
    }).catch(() => {});
    await interaction.reply({ content: `${EMOJI.SUCCESS} تم إرسال اللوحة.`, flags: MessageFlags.Ephemeral }).catch(() => {});
}

async function handleDevCommand(client, interaction) {
    if (!isDev(interaction.user.id)) {
        auditLog('DEV_COMMAND_DENIED', interaction.user.id, '/dev');
        return interaction.reply({ content: 'هذا الأمر للمطور فقط.', flags: MessageFlags.Ephemeral }).catch(() => {});
    }
    auditLog('DEV_COMMAND_OPEN', interaction.user.id, '/dev');
    await interaction.reply({ embeds: [buildDevEmbed(client)], components: buildDevComponents(), flags: MessageFlags.Ephemeral }).catch(() => {});
}

async function handleStatsCommand(client, interaction) {
    const userId = interaction.user.id;
    if (!isDev(userId) && !isAdmin(interaction.memberPermissions) && !isWhitelisted(interaction.guild?.id, userId)) {
        return interaction.reply({ content: 'ليس لديك صلاحية لعرض الإحصائيات.', flags: MessageFlags.Ephemeral }).catch(() => {});
    }
    await interaction.reply({ embeds: [buildStatsEmbed(client)], components: buildStatsComponents(), flags: MessageFlags.Ephemeral }).catch(() => {});
}

async function handleStartButton(interaction) {
    const userId = interaction.user.id;
    const saved = state.db[userId];
    if (saved && saved.token) {
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });
        try {
            await startQuestProcess(interaction, saved.token);
        } catch (err) {
            console.error('[-] startQuestProcess Error:', err.message);
            await interaction.editReply({ embeds: [buildControlEmbed(userId, `${EMOJI.ERROR} فشلت العملية.`, err.message.slice(0, 200), COLORS.DANGER)] }).catch(() => {});
        }
    } else {
        const modal = new ModalBuilder().setCustomId('modal_token').setTitle('إدخال التوكن');
        modal.addComponents(new ActionRowBuilder().addComponents(
            new TextInputBuilder().setCustomId('in_token').setLabel('التوكن').setStyle(TextInputStyle.Short).setRequired(true)
        ));
        await interaction.showModal(modal).catch(() => {});
    }
}

async function handleSaveButton(interaction) {
    const userId = interaction.user.id;
    if (state.db[userId] && state.db[userId].token) return interaction.reply({ content: 'التوكن محفوظ بالفعل.', flags: MessageFlags.Ephemeral }).catch(() => {});
    const modal = new ModalBuilder().setCustomId('modal_save').setTitle('حفظ التوكن');
    modal.addComponents(new ActionRowBuilder().addComponents(
        new TextInputBuilder().setCustomId('in_save_token').setLabel('التوكن').setStyle(TextInputStyle.Short).setRequired(true)
    ));
    await interaction.showModal(modal).catch(() => {});
}

async function handleNotifyButton(interaction) {
    const userId = interaction.user.id;
    if (!state.db[userId]) state.db[userId] = {};
    state.db[userId].notify = !state.db[userId].notify;
    saveDB();
    await interaction.update({
        embeds: [buildControlEmbed(userId, `${EMOJI.READY} جاهز للبدء`, '', COLORS.SECONDARY)],
        components: buildControlComponents(userId)
    }).catch(() => {});
}

module.exports = { handleInteraction };
