const { DEV_ID, CLICK_COOLDOWN_MS } = require('./config');
const { state } = require('./storage');
const { formatTime } = require('./utils');

function isDev(userId) { return userId === DEV_ID; }
function isBlacklisted(userId) { return state.blacklist.includes(userId); }
function isPremium(userId) { return state.premiumUsers.includes(userId); }

function isAdmin(memberPermissions) {
    return !!(memberPermissions && memberPermissions.has('ManageGuild'));
}

function isWhitelisted(guildId, userId) {
    if (!guildId) return false;
    const list = state.whitelist[guildId];
    return Array.isArray(list) && list.includes(userId);
}

// يرجع true لو مسموح، أو نص "الرجاء الانتظار..." لو فيه كول داون
function checkClickCooldown(userId) {
    const now = Date.now();
    const last = state.clickCooldowns.get(userId) || 0;
    if (now - last < CLICK_COOLDOWN_MS) return formatTime(CLICK_COOLDOWN_MS - (now - last));
    state.clickCooldowns.set(userId, now);
    return null;
}

// تحقق مزدوج للمطور - نستخدمها في الأوامر الحساسة
function requireDevInteraction(interaction) {
    if (isDev(interaction.user.id)) return true;
    interaction.reply({ content: 'هذا الأمر للمطور فقط.', flags: 64 }).catch(() => {});
    return false;
}

module.exports = {
    isDev, isBlacklisted, isPremium, isAdmin, isWhitelisted,
    checkClickCooldown, requireDevInteraction
};
