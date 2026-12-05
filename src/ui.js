const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { EMBED_ICON, EMBED_BANNER, BOT_VERSION } = require('./config');
const { state } = require('./storage');
const { COLORS, EMOJI, divider, quote, code, bold } = require('./theme');

const FOOTER = { text: `Y7Z Quests v${BOT_VERSION} • @7_6x`, iconURL: EMBED_ICON };

// ======================== اللوحة الرئيسية ========================
function buildMainEmbed() {
    const desc = [
        `**${EMOJI.SPARKLE} بوت ديسكورد يسحب لك الكويستات تلقائياً**`,
        `${EMOJI.ARROW} بسرعة مضاعفة، بدون أي تعقيد.`,
        divider(),
        `**${EMOJI.START} طريقة الاستخدام**`,
        `${quote('**1.** اضغط زر الدخول إلى لوحة التحكم')}`,
        `${quote('**2.** أدخل التوكن الخاص بحسابك')}`,
        `${quote('**3.** اضغط بدء التنفيذ')}`,
        divider(),
        `**🔒 الخصوصية**`,
        `${quote('جميع بياناتك محفوظة ومحمية.')}`,
        divider(),
        `**${EMOJI.STATUS} ملاحظات**`,
        `${quote(`${EMOJI.BULLET} يستوعب حتى **${state.MAX_CONCURRENT}** شخص في نفس الوقت`)}`,
        `${quote(`${EMOJI.BULLET} كل حساب يمكنه السحب **مرة كل ساعة**`)}`,
        `${quote(`${EMOJI.BULLET} ${EMOJI.CROWN} أصحاب البريميوم لهم أولوية قصوى`)}`
    ].join('\n');

    return new EmbedBuilder()
        .setAuthor({ name: 'Y7Z Quests', iconURL: EMBED_ICON })
        .setTitle(`${EMOJI.SPARKLE} لوحة التحكم الرئيسية`)
        .setDescription(desc)
        .setColor(COLORS.PRIMARY)
        .setImage(EMBED_BANNER)
        .setFooter(FOOTER)
        .setTimestamp();
}

// ======================== لوحة التحكم ========================
function buildControlEmbed(userId, status, realLog = '', color = COLORS.SECONDARY, isRunning = false, spinnerFrame = '⣾') {
    const isSaved = state.db[userId] && state.db[userId].token;
    const notify = state.db[userId] && state.db[userId].notify;
    const isPremium = state.premiumUsers.includes(userId);

    let desc = '';
    if (isPremium) {
        desc += `${EMOJI.CROWN} ${bold('بريميوم — أولوية قصوى')} ${EMOJI.CROWN}\n`;
        desc += `${EMOJI.STAR} ${italic('حسابك في المقدمة دائماً')}\n`;
        desc += divider();
    }

    desc += `**${EMOJI.STATUS} الحالة**\n`;
    desc += quote(`${isRunning ? `${spinnerFrame} ` : ''}${status}`) + '\n';

    if (realLog) {
        desc += `\n**${EMOJI.LOG} اللوق المباشر**\n\`\`\`\n${realLog.slice(-280)}\n\`\`\`\n`;
    }

    const embed = new EmbedBuilder()
        .setAuthor({ name: 'Y7Z Quests', iconURL: EMBED_ICON })
        .setTitle(`${EMOJI.SETTINGS} لوحة التحكم`)
        .setDescription(desc)
        .setColor(isPremium ? COLORS.PREMIUM : color)
        .addFields(
            { name: `${EMOJI.DATA} البيانات`, value: isSaved ? code('محفوظ') : code('غير محفوظ'), inline: true },
            { name: `${EMOJI.NOTIFY} الإشعارات`, value: notify ? code('مفعلة') : code('معطلة'), inline: true },
            { name: `${EMOJI.USERS} المستخدمين`, value: code(`${state.activeUsers.size} / ${state.MAX_CONCURRENT}`), inline: true }
        );

    if (state.operations.lastOp && !isRunning) {
        const ts = Math.floor(new Date(state.operations.lastOp).getTime() / 1000);
        embed.addFields({ name: `${EMOJI.TIME} آخر عملية`, value: `<t:${ts}:R>`, inline: true });
    }

    return embed.setFooter(FOOTER).setTimestamp();
}

function buildControlComponents(userId, isRunning = false) {
    const hasSavedToken = state.db[userId] && state.db[userId].token;
    const notify = state.db[userId] && state.db[userId].notify;

    if (isRunning) {
        return [new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('btn_cancel_operation').setLabel(`${EMOJI.CANCEL} إلغاء العملية`).setStyle(ButtonStyle.Danger),
            new ButtonBuilder().setCustomId('btn_refresh_panel').setLabel(`${EMOJI.REFRESH} تحديث`).setStyle(ButtonStyle.Secondary)
        )];
    }

    return [new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId('btn_start')
            .setLabel(hasSavedToken ? `${EMOJI.START} بدء التنفيذ` : `${EMOJI.DATA} إدخال التوكن والبدء`)
            .setStyle(ButtonStyle.Success),
        new ButtonBuilder().setCustomId('btn_save').setLabel(`${EMOJI.SAVE} حفظ التوكن`).setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
            .setCustomId('btn_notify')
            .setLabel(`${notify ? EMOJI.BELL : EMOJI.BELL_OFF} الإشعارات: ${notify ? 'مفعلة' : 'معطلة'}`)
            .setStyle(notify ? ButtonStyle.Primary : ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId('btn_copy_log').setLabel(`${EMOJI.COPY} نسخ اللوق`).setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId('btn_refresh_panel').setLabel(`${EMOJI.REFRESH}`).setStyle(ButtonStyle.Secondary)
    )];
}

// ======================== لوحة المطور ========================
function buildDevEmbed(client) {
    const uptime = client && client.uptime ? Math.floor(client.uptime / 1000) : 0;
    return new EmbedBuilder()
        .setAuthor({ name: 'Y7Z Quests | Developer', iconURL: EMBED_ICON })
        .setTitle(`${EMOJI.SETTINGS} لوحة تحكم المطور`)
        .setDescription([
            `${EMOJI.SPARKLE} مرحباً بك في لوحة التحكم.`,
            divider(),
            `**${EMOJI.STATUS} الحالة العامة**`,
            `${quote(`${EMOJI.BULLET} الحد الأقصى: ${code(`${state.MAX_CONCURRENT}`)} مستخدم`)}`,
            `${quote(`${EMOJI.BULLET} المحظورين: ${code(`${state.blacklist.length}`)} شخص`)}`,
            `${quote(`${EMOJI.BULLET} التشغيل: <t:${Math.floor((Date.now() - uptime * 1000) / 1000)}:R>`)}`,
            divider(),
            `⚠️ **الأزرار الحمراء تتطلب تأكيد قبل التنفيذ.**`
        ].join('\n'))
        .setColor(COLORS.SECONDARY)
        .setThumbnail(EMBED_ICON)
        .addFields(
            { name: `${EMOJI.USERS} النشطين`, value: code(`${state.activeUsers.size}`), inline: true },
            { name: `${EMOJI.QUEUE} في الانتظار`, value: code(`${state.queueList.length}`), inline: true },
            { name: `${EMOJI.CROWN} بريميوم`, value: code(`${state.premiumUsers.length}`), inline: true }
        )
        .setFooter(FOOTER)
        .setTimestamp();
}

function buildDevComponents() {
    return [
        new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('btn_add_premium').setLabel(`${EMOJI.CROWN} إضافة بريميوم`).setStyle(ButtonStyle.Success),
            new ButtonBuilder().setCustomId('btn_remove_premium').setLabel(`${EMOJI.REMOVE} إزالة بريميوم`).setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId('btn_change_limit').setLabel(`${EMOJI.SETTINGS} تغيير الحد`).setStyle(ButtonStyle.Primary),
            new ButtonBuilder().setCustomId('btn_manage_whitelist').setLabel(`${EMOJI.USERS} الوايتبلست`).setStyle(ButtonStyle.Primary)
        ),
        new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('btn_clear_queue').setLabel(`⚠️ تفريغ الطابور`).setStyle(ButtonStyle.Danger),
            new ButtonBuilder().setCustomId('btn_reset_cooldowns').setLabel(`⚠️ تصفير الكول داون`).setStyle(ButtonStyle.Danger)
        )
    ];
}

module.exports = { buildMainEmbed, buildControlEmbed, buildControlComponents, buildDevEmbed, buildDevComponents };
