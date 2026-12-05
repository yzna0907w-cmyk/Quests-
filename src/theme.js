const COLORS = {
    PRIMARY:   0x5865F2,   // أزرق ديسكورد
    SECONDARY: 0x2B2D31,   // رمادي غامق
    SUCCESS:   0x57F287,   // أخضر
    WARNING:   0xFEE75C,   // أصفر
    DANGER:    0xED4245,   // أحمر
    PREMIUM:   0xF1C40F,   // ذهبي
    INFO:      0x3498DB,   // أزرق فاتح
    DARK:      0x1E1F22    // أسود ديسكورد
};

const EMOJI = {
    // حالة
    READY: '🟢', WORKING: '🟡', SUCCESS: '✅', ERROR: '❌', WAITING: '⏳', BLOCKED: '🚫',
    // أقسام
    STATUS: '📊', DATA: '🔑', NOTIFY: '🔔', USERS: '👥', PREMIUM: '💎', QUEUE: '📋',
    TIME: '⏱️', MEMORY: '💾', PING: '📡', SERVER: '🌐', NODE: '⚙️', TOKENS: '🗝️',
    OPS: '🎯', LOG: '📜', SPARKLE: '✨', STAR: '⭐', CROWN: '👑', GEM: '💠',
    // أزرار
    START: '▶️', SAVE: '💾', REFRESH: '🔄', CANCEL: '🛑', CONFIRM: '✔️',
    SETTINGS: '⚙️', ADD: '➕', REMOVE: '➖', COPY: '📋', BELL: '🔔', BELL_OFF: '🔕',
    // تزيين
    ARROW: '→', BULLET: '•', LINE: '▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬'
};

// 🌀 سبينر متحرك (يونيكود - يشتغل في أي مكان بدون إيموجي مخصص)
const SPINNER = ['⣾', '⣽', '⣻', '⢿', '⡿', '⣟', '⣯', '⣷'];

// 🎯 دوال مساعدة للتصميم الحديث
function divider() { return '\n━━━━━━━━━━━━━━━━━━━━━━━━━━━\n'; }
function smallDivider() { return '\n───────────────\n'; }
function quote(text) { return `> ${text}`; }
function code(text) { return `\`${text}\``; }
function bold(text) { return `**${text}**`; }
function italic(text) { return `*${text}*`; }

module.exports = { COLORS, EMOJI, SPINNER, divider, smallDivider, quote, code, bold, italic };
