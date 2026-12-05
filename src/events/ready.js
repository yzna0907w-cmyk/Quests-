const { updatePresence } = require('../client');

async function handleReady(client) {
    console.log(`[+] Y7Z Quests is online: ${client.user.tag}`);
    updatePresence();
    try {
        await client.application.commands.create({ name: 'quests', description: 'عرض لوحة التحكم بالكويستات' });
        await client.application.commands.create({ name: 'dev', description: 'لوحة تحكم المطور (لإدارة البوت)' });
        await client.application.commands.create({ name: 'stats', description: 'عرض إحصائيات البوت' });
    } catch (e) {}
}

module.exports = { handleReady };
