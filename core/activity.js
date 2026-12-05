const ROTATION_MS = 15 * 60 * 1000;
const THROTTLE_MS = 5000;

let currentIndex = 0;
let lastUpdate = 0;
let pendingUpdate = null;
let clientRef = null;
let getCountFn = () => 0;

function buildActivities() {
    const count = getCountFn();
    return [
        { type: 3, name: `${count} Active User${count !== 1 ? 's' : ''}` },
        { type: 3, name: 'Yzn on top', icon: 'yzn' },
        { type: 3, name: 'Commands', icon: 'yzn' }
    ];
}

function refresh(force = false) {
    if (!clientRef || !clientRef.user) return;
    const now = Date.now();
    if (!force && now - lastUpdate < THROTTLE_MS) {
        if (!pendingUpdate) {
            pendingUpdate = setTimeout(() => {
                pendingUpdate = null;
                refresh(true);
            }, THROTTLE_MS - (now - lastUpdate) + 100);
        }
        return;
    }
    lastUpdate = now;
    const acts = buildActivities();
    const a = acts[currentIndex % acts.length];
    const data = { name: a.name, type: a.type };
    if (a.icon) {
        data.assets = { large_image: a.icon, large_text: 'Y7Z' };
    }
    try { clientRef.user.setActivity(data); } catch (e) {}
}

function start(client, getCount) {
    clientRef = client;
    getCountFn = getCount;
    refresh(true);
    setInterval(() => {
        currentIndex++;
        refresh(true);
    }, ROTATION_MS);
}

// ينادى عليه من panel.js وقت يتغير عدد المستخدمين
function onCountChange() {
    if (currentIndex % 3 === 0) refresh();
}

module.exports = { start, refresh, onCountChange };
