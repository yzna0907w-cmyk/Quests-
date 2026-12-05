const { EmbedBuilder } = require('discord.js');
const { inspect } = require('util');
const { EVAL_COOLDOWN_MS, EVAL_MAX_LENGTH } = require('../config');
const { state } = require('../storage');
const { formatTime, maskSensitive, truncate, auditLog } = require('../utils');
const { COLORS, EMOJI } = require('../theme');

async function handleEval(message, code) {
    if (!code || !code.trim()) return message.reply(`${EMOJI.ERROR} يرجى كتابة كود بعد الأمر.`);
    if (code.length > EVAL_MAX_LENGTH) return message.reply(`${EMOJI.ERROR} الكود طويل جداً. الحد الأقصى ${EVAL_MAX_LENGTH} حرف.`);

    const userId = message.author.id;
    const now = Date.now();
    const last = state.evalCooldowns.get(userId) || 0;
    if (now - last < EVAL_COOLDOWN_MS) {
        return message.reply(`${EMOJI.WAITING} انتظر ${formatTime(EVAL_COOLDOWN_MS - (now - last))} قبل استخدام eval مرة أخرى.`);
    }
    state.evalCooldowns.set(userId, now);

    auditLog('EVAL', userId, code.slice(0, 100).replace(/\n/g, ' '));

    const startTime = performance.now();
    let output;
    let isError = false;

    try {
        let result = await eval(`(async () => { ${code} })()`);
        if (result === undefined) result = 'undefined';
        if (typeof result !== 'string') {
            result = inspect(result, { depth: 2, maxArrayLength: 50, maxStringLength: 2000 });
        }
        output = result;
    } catch (err) {
        isError = true;
        output = (err && err.stack) ? err.stack : String(err);
    }

    const elapsed = (performance.now() - startTime).toFixed(2);
    const rawLength = output.length;

    output = maskSensitive(output);
    output = truncate(output, 3600);

    const embed = new EmbedBuilder()
        .setTitle(isError ? `${EMOJI.ERROR} فشل` : `${EMOJI.SUCCESS} نجاح`)
        .setDescription(`\`\`\`js\n${output}\n\`\`\``)
        .setColor(isError ? COLORS.DANGER : COLORS.SUCCESS)
        .addFields(
            { name: `${EMOJI.TIME} الوقت`, value: `\`${elapsed}ms\``, inline: true },
            { name: `${EMOJI.LOG} الحجم`, value: `\`${rawLength} حرف\``, inline: true }
        )
        .setFooter({ text: 'Eval • Y7Z Quests' })
        .setTimestamp();

    await message.reply({ embeds: [embed] }).catch(() => {});
}

module.exports = { handleEval };
