const { Client, GatewayIntentBits, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ModalBuilder, TextInputBuilder, TextInputStyle, MessageFlags, StringSelectMenuBuilder } = require('discord.js');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const EMBED_ICON = 'https://cdn.discordapp.com/attachments/1503335362146074694/1563797562782388275/a27cfb4e5b0f87c61c8b9d231e64cde7.jpg';
const EMBED_BANNER = 'https://cdn.discordapp.com/attachments/1503335362146074694/1563797562438324314/file_00000000a7ec81f4ab0e173e5ff2fa72.png';

const DEV_ID = process.env.OWNER_ID;
const QUEST_PATH = path.join(__dirname, 'quest-tool');
const PREMIUM_FILE = path.join(__dirname, 'premium_users.json');
const SETTINGS_FILE = path.join(__dirname, 'settings.json');
const WHITELIST_FILE = path.join(__dirname, 'whitelist.json');
const BLACKLIST_FILE = path.join(__dirname, 'blacklist.json');
const OP_COOLDOWN_FILE = path.join(__dirname, 'operation_cooldowns.json');

const OP_COOLDOWN_MS = 60 * 60 * 1000; 
const CLICK_COOLDOWN_MS = 10 * 1000;    

let MAX_CONCURRENT = 15;
if (fs.existsSync(SETTINGS_FILE)) {
    try { const s = JSON.parse(fs.readFileSync(SETTINGS_FILE, 'utf8')); if (s.max_concurrent) MAX_CONCURRENT = s.max_concurrent; } catch (e) {}
}
function saveSettings() { fs.writeFileSync(SETTINGS_FILE, JSON.stringify({ max_concurrent: MAX_CONCURRENT }, null, 2), 'utf8'); }

let db = {};
if (fs.existsSync(DB_FILE)) { try { db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); } catch (e) {} }
function saveDB() { fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf8'); }

let premiumUsers = [];
if (fs.existsSync(PREMIUM_FILE)) { try { premiumUsers = JSON.parse(fs.readFileSync(PREMIUM_FILE, 'utf8')); } catch (e) {} }
function savePremium() { fs.writeFileSync(PREMIUM_FILE, JSON.stringify(premiumUsers, null, 2), 'utf8'); }

let whitelist = {};
if (fs.existsSync(WHITELIST_FILE)) { try { whitelist = JSON.parse(fs.readFileSync(WHITELIST_FILE, 'utf8')); } catch (e) {} }
function saveWhitelist() { fs.writeFileSync(WHITELIST_FILE, JSON.stringify(whitelist, null, 2), 'utf8'); }

let blacklist = [];
if (fs.existsSync(BLACKLIST_FILE)) { try { blacklist = JSON.parse(fs.readFileSync(BLACKLIST_FILE, 'utf8')); } catch (e) {} }
function saveBlacklist() { fs.writeFileSync(BLACKLIST_FILE, JSON.stringify(blacklist, null, 2), 'utf8'); }

let operationCooldowns = {};
if (fs.existsSync(OP_COOLDOWN_FILE)) { try { operationCooldowns = JSON.parse(fs.readFileSync(OP_COOLDOWN_FILE, 'utf8')); } catch (e) {} }
function saveOperationCooldowns() { fs.writeFileSync(OP_COOLDOWN_FILE, JSON.stringify(operationCooldowns, null, 2), 'utf8'); }

let activeUsers = new Set();
let queueList = [];
const clickCooldowns = new Map();

const client = new Client({ 
    intents: [GatewayIntentBits.Guilds, GatewayIntentBits.DirectMessages, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent] 
});

// تحديث الستاتس بشكل مباشر وبدون تعقيد عشان ما يعلق
function updatePresence() {
    if (!client.user) return;
    client.user.setActivity(`Y7Z | ${activeUsers.size}/${MAX_CONCURRENT}`, { type: 3 }).catch(() => {});
}

function formatTime(ms) {
    const totalSecs = Math.floor(ms / 1000);
    const mins = Math.floor(totalSecs / 60);
    const secs = totalSecs % 60;
    if (mins > 0) return `${mins} دقيقة و ${secs} ثانية`;
    return `${secs} ثانية`;
}

client.once('ready', async () => {
    console.log(`[+] Y7Z Quests is online: ${client.user.tag}`);
    updatePresence();
    try {
        await client.application.commands.create({ name: 'quests', description: 'عرض لوحة التحكم بالكويستات' });
        await client.application.commands.create({ name: 'dev', description: 'لوحة تحكم المطور (لإدارة البوت)' });
    } catch (e) {}
});

client.on('messageCreate', async (message) => {
    if (message.author.id !== DEV_ID || message.author.bot) return;
    const args = message.content.split(' ');
    const cmd = args[0].toLowerCase();

    if (cmd === '!bl' || cmd === '!??') {
        if (!args[1]) return message.reply('يرجى كتابة ايدي، يوزر، أو منشن الشخص.');
        let targetUser;
        const mention = message.mentions.users.first();
        if (mention) targetUser = mention;
        else {
            try { targetUser = await client.users.fetch(args[1]); } 
            catch { targetUser = message.guild.members.cache.find(m => m.user.username === args[1])?.user; }
        }
        if (!targetUser) return message.reply('لم يتم العثور على المستخدم.');
        if (targetUser.id === DEV_ID) return message.reply('لا يمكنك حظر نفسك.');
        if (!blacklist.includes(targetUser.id)) {
            blacklist.push(targetUser.id); saveBlacklist();
            message.reply(`تم إضافة <@${targetUser.id}> إلى القائمة السوداء.`);
        } else message.reply('هذا الشخص محظور بالفعل.');
    }

    if (cmd === '!unbl') {
        if (!args[1]) return message.reply('يرجى كتابة ايدي، يوزر، أو منشن الشخص.');
        let targetUser;
        const mention = message.mentions.users.first();
        if (mention) targetUser = mention;
        else {
            try { targetUser = await client.users.fetch(args[1]); } catch { targetUser = message.guild.members.cache.find(m => m.user.username === args[1])?.user; }
        }
        if (!targetUser) return message.reply('لم يتم العثور على المستخدم.');
        if (blacklist.includes(targetUser.id)) {
            blacklist = blacklist.filter(id => id !== targetUser.id); saveBlacklist();
            message.reply(`تم إزالة <@${targetUser.id}> من القائمة السوداء.`);
        } else message.reply('هذا الشخص غير موجود في القائمة السوداء.');
    }
});

function buildMainEmbed() {
    return new EmbedBuilder()
        .setAuthor({ name: 'Y7Z Quests', iconURL: EMBED_ICON })
        .setTitle('لوحة التحكم الرئيسية')
        .setDescription(`بوت ديسكورد يسوي لك الكويستات باضعاف السرعه.\n\n\n**طريقة الاستخدام:**\n\n1. اضغط على زر (الدخول إلى لوحة التحكم) أدناه.\n2. قم بإدخال التوكن الخاص بحسابك.\n3. اضغط على زر (بدء التنفيذ) وسيتم إنجاز المهام تلقائياً.\n\n\n**الخصوصية:**\n\nجميع بياناتك محفوظة ولا يمكن لأي شخص الوصول إليها.\n\n\n**ملاحظة:**\n\nالنظام يستوعب حتى ${MAX_CONCURRENT} أشخاص في نفس الوقت.\nكل حساب يمكنه سحب الكويستات مرة واحدة كل ساعة.`)
        .setColor(0x2b2d31).setImage(EMBED_BANNER)
        .setFooter({ text: 'Developed by - @7_6x', iconURL: EMBED_ICON }).setTimestamp();
}

function buildControlEmbed(userId, status, realLog = '', color = 0x2b2d31) {
    const isSaved = db[userId] && db[userId].token ? 'محفوظ' : 'غير محفوظ';
    const notifyState = db[userId] && db[userId].notify ? 'مفعل' : 'معطل';
    const isPremium = premiumUsers.includes(userId);
    
    let desc = `**الحالة:** ${status}\n\n`;
    if (isPremium) desc += `**الرتبة:** بريميوم (أولوية قصوى)\n\n`;
    if (realLog) desc += `**اللوق المباشر:**\n\`\`\`\n${realLog.slice(-300)}\n\`\`\`\n`;
    
    const embed = new EmbedBuilder().setAuthor({ name: 'Y7Z Quests', iconURL: EMBED_ICON })
        .setTitle('لوحة التحكم').setDescription(desc).setColor(isPremium ? 0xf1c40f : color)
        .addFields(
            { name: 'البيانات', value: `\`${isSaved}\``, inline: true },
            { name: 'الإشعارات', value: `\`${notifyState}\``, inline: true },
            { name: 'المستخدمين', value: `\`${activeUsers.size} / ${MAX_CONCURRENT}\``, inline: true }
        );
    
    return embed.setFooter({ text: 'Developed by - @7_6x', iconURL: EMBED_ICON }).setTimestamp();
}

function buildControlComponents(userId) {
    const hasSavedToken = db[userId] && db[userId].token;
    const notify = db[userId] && db[userId].notify;
    return [new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('btn_start').setLabel(hasSavedToken ? 'بدء التنفيذ' : 'إدخال التوكن والبدء').setStyle(ButtonStyle.Success),
        new ButtonBuilder().setCustomId('btn_save').setLabel('حفظ التوكن').setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId('btn_notify').setLabel(`الإشعارات: ${notify ? 'مفعلة' : 'معطلة'}`).setStyle(notify ? ButtonStyle.Primary : ButtonStyle.Danger)
    )];
}

function buildDevEmbed() {
    return new EmbedBuilder().setAuthor({ name: 'Y7Z Quests | Developer Panel', iconURL: EMBED_ICON })
        .setTitle('لوحة تحكم المطور')
        .setDescription(`مرحباً بك في لوحة التحكم.\n\n**الحد الأقصى الحالي:** \`${MAX_CONCURRENT}\` مستخدم.\n**المحظورين:** \`${blacklist.length}\` شخص.`)
        .setColor(0xed4245)
        .addFields(
            { name: 'المستخدمين النشطين', value: `\`${activeUsers.size}\``, inline: true },
            { name: 'في الانتظار', value: `\`${queueList.length}\``, inline: true },
            { name: 'مستخدمي البريميوم', value: `\`${premiumUsers.length}\``, inline: true }
        ).setFooter({ text: 'Developed by - @7_6x', iconURL: EMBED_ICON }).setTimestamp();
}

function buildDevComponents() {
    return [
        new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('btn_add_premium').setLabel('إضافة بريميوم').setStyle(ButtonStyle.Success),
            new ButtonBuilder().setCustomId('btn_remove_premium').setLabel('إزالة بريميوم').setStyle(ButtonStyle.Danger),
            new ButtonBuilder().setCustomId('btn_clear_queue').setLabel('تفريغ الطابور').setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId('btn_change_limit').setLabel('تغيير الحد الأقصى').setStyle(ButtonStyle.Primary)
        ),
        new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('btn_manage_whitelist').setLabel('إدارة صلاحيات إرسال اللوحة').setStyle(ButtonStyle.Primary),
            new ButtonBuilder().setCustomId('btn_reset_cooldowns').setLabel('تصفير الكول داون للجميع').setStyle(ButtonStyle.Danger)
        )
    ];
}

client.on('interactionCreate', async (interaction) => {
    try {
        if (blacklist.includes(interaction.user.id)) return interaction.reply({ content: 'أنت محظور من استخدام هذا البوت نهائياً.', flags: MessageFlags.Ephemeral }).catch(() => {});

        if (interaction.isButton() || interaction.isModalSubmit()) {
            const now = Date.now();
            if (clickCooldowns.has(interaction.user.id)) {
                const exp = clickCooldowns.get(interaction.user.id) + CLICK_COOLDOWN_MS;
                if (now < exp) return interaction.reply({ content: `الرجاء الانتظار ${formatTime(exp - now)} قبل المحاولة مرة أخرى.`, flags: MessageFlags.Ephemeral }).catch(() => {});
            }
            clickCooldowns.set(interaction.user.id, now);
        }

        if (interaction.isChatInputCommand() && interaction.commandName === 'quests') {
            const isDev = interaction.user.id === DEV_ID;
            const isAdmin = interaction.member.permissions.has('ManageGuild');
            const isWhitelisted = whitelist[interaction.guild.id]?.includes(interaction.user.id);
            if (!isDev && !isAdmin && !isWhitelisted) return interaction.reply({ content: 'ليس لديك صلاحية لإرسال اللوحة في هذا السيرفر.', flags: MessageFlags.Ephemeral }).catch(() => {});
            await interaction.channel.send({ embeds: [buildMainEmbed()], components: [new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('btn_open_panel').setLabel('الدخول إلى لوحة التحكم').setStyle(ButtonStyle.Primary))] });
            await interaction.reply({ content: 'تم إرسال اللوحة.', flags: MessageFlags.Ephemeral }).catch(() => {});
        }

        if (interaction.isChatInputCommand() && interaction.commandName === 'dev') {
            if (interaction.user.id !== DEV_ID) return;
            await interaction.reply({ embeds: [buildDevEmbed()], components: buildDevComponents(), flags: MessageFlags.Ephemeral }).catch(() => {});
        }

        if (interaction.isButton() && interaction.customId === 'btn_open_panel') {
            await interaction.reply({ embeds: [buildControlEmbed(interaction.user.id, 'جاهز للبدء', '', 0x5865f2)], components: buildControlComponents(interaction.user.id), flags: MessageFlags.Ephemeral }).catch(() => {});
        }

        if (interaction.isButton() && interaction.customId === 'btn_reset_cooldowns') {
            if (interaction.user.id !== DEV_ID) return;
            operationCooldowns = {}; saveOperationCooldowns();
            return interaction.reply({ content: 'تم تصفير الكول داون لجميع المستخدمين.', flags: MessageFlags.Ephemeral }).catch(() => {});
        }

        if (interaction.isButton() && ['btn_add_premium', 'btn_remove_premium', 'btn_clear_queue', 'btn_change_limit', 'btn_manage_whitelist'].includes(interaction.customId)) {
            if (interaction.user.id !== DEV_ID) return;
            if (interaction.customId === 'btn_clear_queue') { queueList = []; return interaction.reply({ content: 'تم تفريغ الطابور بنجاح.', flags: MessageFlags.Ephemeral }).catch(() => {}); }
            if (interaction.customId === 'btn_change_limit') {
                const modal = new ModalBuilder().setCustomId('modal_dev_limit').setTitle('تغيير الحد الأقصى');
                modal.addComponents(new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('new_limit').setLabel('الرقم الجديد (1-50)').setStyle(TextInputStyle.Short).setRequired(true)));
                return await interaction.showModal(modal).catch(() => {});
            }
            if (interaction.customId === 'btn_manage_whitelist') {
                const guilds = client.guilds.cache.first(25);
                if (guilds.length === 0) return interaction.reply({ content: 'البوت ليس في أي سيرفر.', flags: MessageFlags.Ephemeral }).catch(() => {});
                const selectMenu = new StringSelectMenuBuilder().setCustomId('select_whitelist_guild').setPlaceholder('اختر السيرفر').addOptions(guilds.map(g => ({ label: g.name, value: g.id })));
                return interaction.reply({ content: 'اختر السيرفر:', components: [new ActionRowBuilder().addComponents(selectMenu)], flags: MessageFlags.Ephemeral }).catch(() => {});
            }
            const action = interaction.customId === 'btn_add_premium' ? 'add' : 'remove';
            const modal = new ModalBuilder().setCustomId(`modal_dev_${action}`).setTitle(action === 'add' ? 'إضافة بريميوم' : 'إزالة بريميوم');
            modal.addComponents(new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('user_id').setLabel('ايدي المستخدم').setStyle(TextInputStyle.Short).setRequired(true)));
            await interaction.showModal(modal).catch(() => {});
        }

        if (interaction.isStringSelectMenu() && interaction.customId === 'select_whitelist_guild') {
            const guildId = interaction.values[0];
            const modal = new ModalBuilder().setCustomId(`modal_whitelist_${guildId}`).setTitle('منح صلاحية إرسال اللوحة');
            modal.addComponents(new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('user_id').setLabel('ايدي المستخدم').setStyle(TextInputStyle.Short).setRequired(true)));
            await interaction.showModal(modal).catch(() => {});
        }

        if (interaction.isModalSubmit()) {
            const userId = interaction.user.id;
            if (interaction.customId === 'modal_token') {
                const token = interaction.fields.getTextInputValue('in_token');
                await interaction.deferReply({ flags: MessageFlags.Ephemeral });
                return await startQuestProcess(interaction, token);
            }
            if (interaction.customId === 'modal_save') {
                const token = interaction.fields.getTextInputValue('in_save_token');
                if (!db[userId]) db[userId] = {};
                db[userId].token = token; db[userId].notify = db[userId].notify || false; saveDB();
                return interaction.reply({ embeds: [new EmbedBuilder().setDescription('تم حفظ التوكن بنجاح.').setColor(0x57f287)], flags: MessageFlags.Ephemeral }).catch(() => {});
            }
            if (interaction.customId === 'modal_dev_limit') {
                const newLimit = parseInt(interaction.fields.getTextInputValue('new_limit'));
                if (isNaN(newLimit) || newLimit < 1 || newLimit > 50) return interaction.reply({ content: 'يرجى إدخال رقم بين 1 و 50.', flags: MessageFlags.Ephemeral }).catch(() => {});
                MAX_CONCURRENT = newLimit; saveSettings(); updatePresence();
                return interaction.reply({ content: `تم تغيير الحد الأقصى إلى ${MAX_CONCURRENT}.`, flags: MessageFlags.Ephemeral }).catch(() => {});
            }
            if (interaction.customId.startsWith('modal_whitelist_')) {
                const guildId = interaction.customId.split('_')[2];
                const targetId = interaction.fields.getTextInputValue('user_id');
                if (!whitelist[guildId]) whitelist[guildId] = [];
                if (!whitelist[guildId].includes(targetId)) {
                    whitelist[guildId].push(targetId); saveWhitelist();
                    return interaction.reply({ content: `تم منح <@${targetId}> صلاحية الإرسال.`, flags: MessageFlags.Ephemeral }).catch(() => {});
                }
                return interaction.reply({ content: 'المستخدم يملك الصلاحية مسبقاً.', flags: MessageFlags.Ephemeral }).catch(() => {});
            }
            if (interaction.customId.startsWith('modal_dev_')) {
                const action = interaction.customId.split('_')[2];
                const targetId = interaction.fields.getTextInputValue('user_id');
                if (action === 'add' && !premiumUsers.includes(targetId)) {
                    premiumUsers.push(targetId); savePremium();
                    return interaction.reply({ content: `تم إضافة <@${targetId}> للبريميوم.`, flags: MessageFlags.Ephemeral }).catch(() => {});
                } else if (action === 'remove') {
                    premiumUsers = premiumUsers.filter(id => id !== targetId); savePremium();
                    return interaction.reply({ content: `تم إزالة <@${targetId}> من البريميوم.`, flags: MessageFlags.Ephemeral }).catch(() => {});
                }
            }
        }

        if (interaction.isButton() && ['btn_start', 'btn_save', 'btn_notify'].includes(interaction.customId)) {
            if (interaction.replied || interaction.deferred) return;
            const userId = interaction.user.id;
            if (interaction.customId === 'btn_start') {
                const saved = db[userId];
                if (saved && saved.token) {
                    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
                    await startQuestProcess(interaction, saved.token);
                } else {
                    const modal = new ModalBuilder().setCustomId('modal_token').setTitle('إدخال التوكن');
                    modal.addComponents(new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('in_token').setLabel('التوكن').setStyle(TextInputStyle.Short).setRequired(true)));
                    await interaction.showModal(modal).catch(() => {});
                }
            }
            if (interaction.customId === 'btn_save') {
                if (db[userId] && db[userId].token) return interaction.reply({ content: 'التوكن محفوظ بالفعل.', flags: MessageFlags.Ephemeral }).catch(() => {});
                const modal = new ModalBuilder().setCustomId('modal_save').setTitle('حفظ التوكن');
                modal.addComponents(new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('in_save_token').setLabel('التوكن').setStyle(TextInputStyle.Short).setRequired(true)));
                await interaction.showModal(modal).catch(() => {});
            }
            if (interaction.customId === 'btn_notify') {
                if (!db[userId]) db[userId] = {};
                db[userId].notify = !db[userId].notify; saveDB();
                await interaction.update({ embeds: [buildControlEmbed(userId, 'جاهز للبدء', '', 0x5865f2)], components: buildControlComponents(userId) }).catch(() => {});
            }
        }
    } catch (err) { console.error('[-] Interaction Error:', err.message); }
});

async function startQuestProcess(interaction, token) {
    const userId = interaction.user.id;
    const isDev = userId === DEV_ID;
    const isPremium = premiumUsers.includes(userId);

    if (!isDev) {
        const lastOp = operationCooldowns[userId] || 0;
        const now = Date.now();
        if (now - lastOp < OP_COOLDOWN_MS) {
            const remaining = OP_COOLDOWN_MS - (now - lastOp);
            return interaction.editReply({ 
                embeds: [new EmbedBuilder().setTitle('الحد المسموح').setDescription(`**يمكنك سحب الكويستات مرة واحدة فقط كل ساعة.**\n\nالرجاء الانتظار **${formatTime(remaining)}** قبل المحاولة مرة أخرى.`).setColor(0xed4245)]
            }).catch(() => {});
        }
    }

    if (activeUsers.has(userId)) return interaction.editReply({ embeds: [buildControlEmbed(userId, 'لديك عملية جارية بالفعل', '', 0xed4245)] }).catch(() => {});

    if (activeUsers.size >= MAX_CONCURRENT) {
        if (!isPremium && !isDev) {
            if (!queueList.includes(userId)) queueList.push(userId);
            const pos = queueList.indexOf(userId) + 1;
            return interaction.editReply({ embeds: [new EmbedBuilder().setDescription(`النظام ممتلئ. ترتيبك في الطابور: **${pos}**`).setColor(0xfee75c)] }).catch(() => {});
        }
    }

    if (!isDev) {
        operationCooldowns[userId] = Date.now();
        saveOperationCooldowns();
    }

    activeUsers.add(userId);
    updatePresence();
    
    const color = isPremium ? 0xf1c40f : 0xfee75c;
    let currentLog = 'جاري تشغيل البوت...';
    
    await interaction.editReply({ embeds: [buildControlEmbed(userId, 'جاري العمل...', currentLog, color)] }).catch(() => {});

    // 🔥 تحديث اللوحة كل 6 ثواني فقط عشان نتجنب الـ Rate Limit اللي كان معلق البوت
    const progressInterval = setInterval(() => {
        interaction.editReply({ embeds: [buildControlEmbed(userId, 'جاري سحب الكويستات...', currentLog, color)] }).catch(() => {});
    }, 6000);

    const child = spawn(TSX_PATH, ['bot.ts'], { cwd: QUEST_PATH, env: { ...process.env, TOKEN: token } });

    let stderr = '';
    child.stdout.on('data', (data) => {
        const text = data.toString();
        const clean = text.replace(/\x1b\[[0-9;]*m/g, '').trim();
        if (clean) {
            currentLog = clean; // نخزن اللوق بس ما نحدث الرسالة على طول
        }
    });

    child.stderr.on('data', d => stderr += d.toString());

    child.on('close', async (code) => {
        clearInterval(progressInterval); // نوقف التحديث الدوري
        activeUsers.delete(userId);
        updatePresence();
        checkQueue();

        const isSuccess = code === 0;
        const finalColor = isSuccess ? 0x57f287 : 0xed4245;
        const statusText = isSuccess ? 'اكتملت العملية الحين، راجع حسابك.' : 'فشلت العملية.';

        const finalLog = isSuccess ? currentLog : stderr.slice(0, 300);

        await interaction.editReply({ embeds: [buildControlEmbed(userId, statusText, finalLog, finalColor)] }).catch(() => {});

        if (db[userId] && db[userId].notify) {
            try {
                const user = await client.users.fetch(userId);
                const dmEmbed = new EmbedBuilder()
                    .setAuthor({ name: 'Y7Z Quests', iconURL: EMBED_ICON })
                    .setTitle(isSuccess ? 'تمت العملية' : 'فشلت العملية')
                    .setDescription(isSuccess ? 'خلصنا الشغل، يمكنك الآن مراجعة حسابك.' : `السبب:\n\`\`\`${stderr.slice(0, 1000)}\`\`\``)
                    .setColor(finalColor).setImage(EMBED_BANNER)
                    .setFooter({ text: 'Developed by - @7_6x', iconURL: EMBED_ICON }).setTimestamp();
                await user.send({ embeds: [dmEmbed] }).catch(() => {});
            } catch (e) {}
        }
    });
}

async function checkQueue() {
    if (queueList.length > 0 && activeUsers.size < MAX_CONCURRENT) {
        const nextUser = queueList.shift();
        try {
            const user = await client.users.fetch(nextUser);
            const dmEmbed = new EmbedBuilder().setAuthor({ name: 'Y7Z Quests', iconURL: EMBED_ICON }).setTitle('توفرت مساحة').setDescription('مساحة متاحة الآن، يمكنك التوجه للوحة والبدء.').setColor(0x57f287).setFooter({ text: 'Developed by - @7_6x', iconURL: EMBED_ICON }).setTimestamp();
            await user.send({ embeds: [dmEmbed] }).catch(() => {});
        } catch(e) {}
    }
    updatePresence();
}

client.on('error', (err) => console.error('[-] Client Error:', err.message));
process.on('unhandledRejection', (reason) => console.error('[-] Unhandled Rejection:', reason));
process.on('uncaughtException', (err) => console.error('[-] Uncaught Exception:', err.message));

client.login(process.env.PANEL_TOKEN);
