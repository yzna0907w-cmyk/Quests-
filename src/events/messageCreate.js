const { DEV_ID } = require('../config');
const { state, saveBlacklist } = require('../storage');
const { auditLog } = require('../utils');
const { handleEval } = require('../handlers/evalHandler');

async function handleMessage(client, message) {
    if (message.author.bot) return;
    if (message.author.id !== DEV_ID) return;

    const content = message.content;
    const args = content.split(' ');
    const cmd = (args[0] || '').toLowerCase();

    // !bl أو !??
    if (cmd === '!bl' || cmd === '!??') {
        if (!args[1]) return message.reply('يرجى كتابة ايدي، يوزر، أو منشن الشخص.').catch(() => {});
        let targetUser;
        const mention = message.mentions.users.first();
        if (mention) targetUser = mention;
        else {
            try { targetUser = await client.users.fetch(args[1]); }
            catch {
                targetUser = message.guild?.members?.cache?.find(m => m.user.username === args[1])?.user;
            }
        }
        if (!targetUser) return message.reply('لم يتم العثور على المستخدم.').catch(() => {});
        if (targetUser.id === DEV_ID) return message.reply('لا يمكنك حظر نفسك.').catch(() => {});

        if (!state.blacklist.includes(targetUser.id)) {
            state.blacklist.push(targetUser.id);
            saveBlacklist();
            auditLog('BLACKLIST_ADD', DEV_ID, targetUser.id);
            message.reply(`تم إضافة <@${targetUser.id}> إلى القائمة السوداء.`).catch(() => {});
        } else {
            message.reply('هذا الشخص محظور بالفعل.').catch(() => {});
        }
        return;
    }

    // !unbl
    if (cmd === '!unbl') {
        if (!args[1]) return message.reply('يرجى كتابة ايدي، يوزر، أو منشن الشخص.').catch(() => {});
        let targetUser;
        const mention = message.mentions.users.first();
        if (mention) targetUser = mention;
        else {
            try { targetUser = await client.users.fetch(args[1]); }
            catch {
                targetUser = message.guild?.members?.cache?.find(m => m.user.username === args[1])?.user;
            }
        }
        if (!targetUser) return message.reply('لم يتم العثور على المستخدم.').catch(() => {});
        if (state.blacklist.includes(targetUser.id)) {
            state.blacklist = state.blacklist.filter(id => id !== targetUser.id);
            saveBlacklist();
            auditLog('BLACKLIST_REMOVE', DEV_ID, targetUser.id);
            message.reply(`تم إزالة <@${targetUser.id}> من القائمة السوداء.`).catch(() => {});
        } else {
            message.reply('هذا الشخص غير موجود في القائمة السوداء.').catch(() => {});
        }
        return;
    }

    // !eval / !ev
    if (cmd === '!eval' || cmd === '!ev') {
        const code = content.slice(args[0].length).trim();
        return handleEval(message, code);
    }
}

module.exports = { handleMessage };
