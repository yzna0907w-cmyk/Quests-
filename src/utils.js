function formatTime(ms) {
    const totalSecs = Math.floor(ms / 1000);
    const mins = Math.floor(totalSecs / 60);
    const secs = totalSecs % 60;
    if (mins > 0) return `${mins} دقيقة و ${secs} ثانية`;
    return `${secs} ثانية`;
}

// يخفي أي توكن أو بيانات حساسة من نص
function maskSensitive(text) {
    if (!text) return text;
    let out = String(text);
    // توكنات ديسكورد
    out = out.replace(/[A-Za-z0-9_-]{20,30}\.[A-Za-z0-9_-]{6}\.[A-Za-z0-9_-]{20,40}/g, '•••REDACTED_TOKEN•••');
    // توكن البوت من البيئة لو ظهر
    if (process.env.PANEL_TOKEN) out = out.split(process.env.PANEL_TOKEN).join('•••REDACTED_TOKEN•••');
    return out;
}

function truncate(str, max = 3800) {
    const s = String(str ?? '');
    return s.length > max ? s.slice(0, max) + '\n... (truncated)' : s;
}

function auditLog(action, actor, details) {
    console.log(`[AUDIT] ${new Date().toISOString()} | ${action} | ${actor || '-'} | ${details || '-'}`);
}

module.exports = { formatTime, maskSensitive, truncate, auditLog };
