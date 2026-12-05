const { spawn } = require('child_process');
const { EmbedBuilder } = require('discord.js');
const { DEV_ID, QUEST_PATH, TSX_PATH, TSX_ARGS, OP_COOLDOWN_MS, EMBED_ICON, EMBED_BANNER } = require('../config');
const { state, saveOperationCooldowns, saveOperations } = require('../storage');
const { buildControlEmbed, buildControlComponents } = require('../ui');
const { formatTime } = require('../utils');
const { getClient, updatePresence } = require('../client');
const { COLORS, EMOJI, SPINNER, divider, quote } = require('../theme');

async function startQuestProcess(interaction, token) {
    const client = getClient();
    const userId = interaction.user.id;
    const isDevUser = userId === DEV_ID;
    const isPremiumUser = state.premiumUsers.includes(userId);

    // 1) كول داون
    if (!isDevUser) {
        const lastOp = state.operationCooldowns[userId] || 0;
        const now = Date.now();
        if (now - lastOp < OP_COOLDOWN_MS) {
            const remaining = OP_COOLDOWN_MS - (now - lastOp);
            return interaction.editReply({
                embeds: [new EmbedBuilder()
                    .setTitle(`${EMOJI.WAITING} الحد المسموح`)
                    .setDescription(`**يمكنك سحب الكويستات مرة واحدة فقط كل ساعة.**\n\n${EMOJI.TIME} الرجاء الانتظار **${formatTime(remaining)}** قبل المحاولة مرة أخرى.`)
                    .setColor(COLORS.DANGER)]
            }).catch(() => {});
        }
    }

    // 2) عملية جارية؟
    if (state.activeUsers.has(userId)) {
        return interaction.editReply({ embeds: [buildControlEmbed(userId, 'لديك عملية جارية بالفعل', '', COLORS.DANGER, true)] }).catch(() => {});
    }

    // 3) طابور
    if (state.activeUsers.size >= state.MAX_CONCURRENT && !isPremiumUser && !isDevUser) {
        if (!state.queueList.includes(userId)) state.queueList.push(userId);
        const pos = state.queueList.indexOf(userId) + 1;
        return interaction.editReply({
            embeds: [new EmbedBuilder().setDescription(`${EMOJI.WAITING} النظام ممتلئ.\n${EMOJI.QUEUE} ترتيبك في الطابور: **${pos}**`).setColor(COLORS.WARNING)]
        }).catch(() => {});
    }

    // 4) كول داون
    if (!isDevUser) {
        state.operationCooldowns[userId] = Date.now();
        saveOperationCooldowns();
    }

    state.activeUsers.add(userId);
    updatePresence();

    let currentLog = 'جاري تشغيل البوت...';
    let spinnerIdx = 0;

    // 5) الرسالة الأولى مع السبينر
    await interaction.editReply({
        embeds: [buildControlEmbed(userId, 'جاري العمل...', currentLog, COLORS.SECONDARY, true, SPINNER[0])],
        components: buildControlComponents(userId, true)
    }).catch(() => {});

    // 6) 🔔 إشعار بدء العملية (DM)
    if (state.db[userId] && state.db[userId].notify) {
        try {
            const user = await client.users.fetch(userId);
            const startEmbed = new EmbedBuilder()
                .setAuthor({ name: 'Y7Z Quests', iconURL: EMBED_ICON })
                .setTitle(`${EMOJI.START} بدأت العملية`)
                .setDescription(`${quote('جاري سحب الكويستات لحسابك...')}\n\n${EMOJI.WAITING} ${italic('سيتم إشعارك عند الانتهاء.')}`)
                .setColor(COLORS.INFO)
                .setFooter({ text: 'Developed by - @7_6x', iconURL: EMBED_ICON })
                .setTimestamp();
            await user.send({ embeds: [startEmbed] }).catch(() => {});
        } catch (e) {}
    }

    // 7) تحديث دوري مع سبينر متحرك
    const progressInterval = setInterval(() => {
        spinnerIdx = (spinnerIdx + 1) % SPINNER.length;
        interaction.editReply({
            embeds: [buildControlEmbed(userId, 'جاري سحب الكويستات...', currentLog, COLORS.SECONDARY, true, SPINNER[spinnerIdx])],
            components: buildControlComponents(userId, true)
        }).catch(() => {});
    }, 6000);

    // 8) تشغيل العملية
    let child;
    try {
        child = spawn(TSX_PATH, TSX_ARGS, { cwd: QUEST_PATH, env: { ...process.env, TOKEN: token } });
    } catch (spawnErr) {
        clearInterval(progressInterval);
        state.activeUsers.delete(userId);
        updatePresence();
        checkQueue();
        return interaction.editReply({
            embeds: [buildControlEmbed(userId, 'فشلت العملية.', String(spawnErr.message || spawnErr).slice(0, 200), COLORS.DANGER)],
            components: buildControlComponents(userId, false)
        }).catch(() => {});
    }

    state.activeProcesses.set(userId, child);

    let stderr = '';
    let finished = false;

    child.stdout.on('data', (data) => {
        const text = data.toString();
        const clean = text.replace(/\x1b\[[0-9;]*m/g, '').trim();
        if (clean) currentLog = clean;
    });

    child.stderr.on('data', d => { stderr += d.toString(); });

    // 9) خطأ
    child.on('error', (err) => {
        if (finished) return;
        finished = true;
        clearInterval(progressInterval);
        state.activeUsers.delete(userId);
        state.activeProcesses.delete(userId);
        updatePresence();
        checkQueue();
        interaction.editReply({
            embeds: [buildControlEmbed(userId, 'فشلت العملية.', String(err.message || err).slice(0, 200), COLORS.DANGER)],
            components: buildControlComponents(userId, false)
        }).catch(() => {});
    });

    // 10) النهاية
    child.on('close', async (code) => {
        if (finished) return;
        finished = true;
        clearInterval(progressInterval);
        state.activeUsers.delete(userId);
        state.activeProcesses.delete(userId);
        updatePresence();
        checkQueue();

        const isSuccess = code === 0;
        const finalColor = isSuccess ? COLORS.SUCCESS : COLORS.DANGER;
        const statusText = isSuccess ? `${EMOJI.SUCCESS} اكتملت العملية، راجع حسابك.` : `${EMOJI.ERROR} فشلت العملية.`;
        const finalLog = isSuccess ? currentLog : stderr.slice(0, 300);

        state.operations.total++;
        if (isSuccess) state.operations.success++;
        else state.operations.failed++;
        state.operations.lastOp = new Date().toISOString();
        saveOperations();

        await interaction.editReply({
            embeds: [buildControlEmbed(userId, statusText, finalLog, finalColor, false)],
            components: buildControlComponents(userId, false)
        }).catch(() => {});

        // 11) 🔔 إشعار النهاية (DM)
        if (state.db[userId] && state.db[userId].notify) {
            try {
                const user = await client.users.fetch(userId);
                const dmEmbed = new EmbedBuilder()
                    .setAuthor({ name: 'Y7Z Quests', iconURL: EMBED_ICON })
                    .setTitle(isSuccess ? `${EMOJI.SUCCESS} تمت العملية` : `${EMOJI.ERROR} فشلت العملية`)
                    .setDescription(isSuccess
                        ? `${quote('خلصنا الشغل، يمكنك الآن مراجعة حسابك.')}\n\n${EMOJI.STAR} ${italic('شكراً لاستخدامك Y7Z Quests.')}`
                        : `${EMOJI.LOG} السبب:\n\`\`\`${stderr.slice(0, 1000)}\`\`\``)
                    .setColor(finalColor)
                    .setImage(EMBED_BANNER)
                    .setFooter({ text: 'Developed by - @7_6x', iconURL: EMBED_ICON })
                    .setTimestamp();
                await user.send({ embeds: [dmEmbed] }).catch(() => {});
            } catch (e) {}
        }
    });
}

async function checkQueue() {
    const client = getClient();
    if (state.queueList.length > 0 && state.activeUsers.size < state.MAX_CONCURRENT) {
        const nextUser = state.queueList.shift();
        try {
            const user = await client.users.fetch(nextUser);
            const dmEmbed = new EmbedBuilder()
                .setAuthor({ name: 'Y7Z Quests', iconURL: EMBED_ICON })
                .setTitle(`${EMOJI.SUCCESS} توفرت مساحة`)
                .setDescription('مساحة متاحة الآن، يمكنك التوجه للوحة والبدء.')
                .setColor(COLORS.SUCCESS)
                .setFooter({ text: 'Developed by - @7_6x', iconURL: EMBED_ICON })
                .setTimestamp();
            await user.send({ embeds: [dmEmbed] }).catch(() => {});
        } catch (e) {}
    }
    updatePresence();
}

module.exports = { startQuestProcess, checkQueue };
