const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { EMBED_ICON, BOT_VERSION } = require('../config');
const { state } = require('../storage');
const { COLORS, EMOJI } = require('../theme');

function formatUptime(ms) {
    const totalSecs = Math.floor(ms / 1000);
    const days = Math.floor(totalSecs / 86400);
    const hours = Math.floor((totalSecs % 86400) / 3600);
    const mins = Math.floor((totalSecs % 3600) / 60);
    const secs = totalSecs % 60;
    const parts = [];
    if (days > 0) parts.push(`${days}ي`);
    if (hours > 0) parts.push(`${hours}س`);
    if (mins > 0) parts.push(`${mins}د`);
    parts.push(`${secs}ث`);
    return parts.join(' ');
}

function formatBytes(bytes) {
    const units = ['B', 'KB', 'MB', 'GB'];
    let i = 0, v = bytes;
    while (v >= 1024 && i < units.length - 1) { v /= 1024; i++; }
    return `${v.toFixed(1)} ${units[i]}`;
}

function buildStatsEmbed(client) {
    const uptime = formatUptime(client.uptime || 0);
    const ping = Math.round(client.ws.ping);
    const guildCount = client.guilds.cache.size;
    const memberTotal = client.guilds.cache.reduce((acc, g) => acc + (g.memberCount || 0), 0);
    const mem = process.memoryUsage();

    const tokensSaved = Object.values(state.db).filter(u => u && u.token).length;
    const notifyOn = Object.values(state.db).filter(u => u && u.notify).length;
    const whitelistTotal = Object.values(state.whitelist).reduce((acc, arr) => acc + (Array.isArray(arr) ? arr.length : 0), 0);

    const ops = state.operations;
    const successRate = ops.total > 0 ? ((ops.success / ops.total) * 100).toFixed(1) : '0.0';
    const lastOpTs = ops.lastOp ? Math.floor(new Date(ops.lastOp).getTime() / 1000) : null;

    const embed = new EmbedBuilder()
        .setAuthor({ name: 'Y7Z Quests | Statistics', iconURL: EMBED_ICON })
        .setTitle(`${EMOJI.STATUS} إحصائيات البوت`)
        .setDescription(`> نسخة \`v${BOT_VERSION}\` • إحصائيات حية.`)
        .setColor(COLORS.PRIMARY)
        .setThumbnail(EMBED_ICON)
        .addFields(
            { name: `${EMOJI.TIME} التشغيل`, value: `\`${uptime}\``, inline: true },
            { name: `${EMOJI.PING} البينق`, value: `\`${ping}ms\``, inline: true },
            { name: `${EMOJI.NODE} Node.js`, value: `\`${process.version}\``, inline: true },
            { name: `${EMOJI.SERVER} السيرفرات`, value: `\`${guildCount}\``, inline: true },
            { name: `${EMOJI.USERS} أعضاء السيرفرات`, value: `\`${memberTotal}\``, inline: true },
            { name: `${EMOJI.MEMORY} الذاكرة`, value: `\`${formatBytes(mem.rss)}\``, inline: true },
            { name: `🟡 النشطين الآن`, value: `\`${state.activeUsers.size}/${state.MAX_CONCURRENT}\``, inline: true },
            { name: `${EMOJI.QUEUE} في الطابور`, value: `\`${state.queueList.length}\``, inline: true },
            { name: `${EMOJI.PREMIUM} بريميوم`, value: `\`${state.premiumUsers.length}\``, inline: true },
            { name: `${EMOJI.BLOCKED} محظورين`, value: `\`${state.blacklist.length}\``, inline: true },
            { name: `${EMOJI.USERS} وايتبلست`, value: `\`${whitelistTotal}\``, inline: true },
            { name: `${EMOJI.TOKENS} توكنات محفوظة`, value: `\`${tokensSaved}\``, inline: true },
            { name: `${EMOJI.NOTIFY} إشعارات مفعلة`, value: `\`${notifyOn}\``, inline: true },
            { name: `${EMOJI.OPS} عمليات كلية`, value: `\`${ops.total}\``, inline: true },
            { name: `${EMOJI.SUCCESS} نسبة النجاح`, value: `\`${successRate}%\``, inline: true }
        );

    if (lastOpTs) {
        embed.addFields({ name: `${EMOJI.TIME} آخر عملية`, value: `<t:${lastOpTs}:R>`, inline: true });
    }

    return embed.setFooter({ text: `Developed by - @7_6x • v${BOT_VERSION}`, iconURL: EMBED_ICON }).setTimestamp();
}

function buildStatsComponents() {
    return [new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('btn_stats_refresh').setLabel(`${EMOJI.REFRESH} تحديث`).setStyle(ButtonStyle.Primary)
    )];
}

module.exports = { buildStatsEmbed, buildStatsComponents };
