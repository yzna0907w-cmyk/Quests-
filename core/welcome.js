const { createCanvas, loadImage, GlobalFonts } = require('@napi-rs/canvas');
const { AttachmentBuilder, EmbedBuilder } = require('discord.js');
const fs = require('fs');
const path = require('path');

const W = 1024;
const H = 560;

const BLACK = '#0a0a0a';
const GOLD = '#d4af37';
const GOLD_LIGHT = '#f0d47a';
const GOLD_DIM = '#8a7020';
const WHITE = '#ffffff';

function tryRegisterFonts() {
    try {
        const fontPath = path.join(__dirname, '../assets/Cairo-Bold.ttf');
        if (fs.existsSync(fontPath)) GlobalFonts.registerFromPath(fontPath, 'Cairo');
    } catch {}
}
tryRegisterFonts();

function drawBackground(ctx) {
    ctx.fillStyle = BLACK;
    ctx.fillRect(0, 0, W, H);
    const g = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, W / 2);
    g.addColorStop(0, 'rgba(212, 175, 55, 0.05)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
}

function drawFrame(ctx) {
    // خط ذهبي علوي
    const top = ctx.createLinearGradient(0, 0, W, 0);
    top.addColorStop(0, 'rgba(212, 175, 55, 0)');
    top.addColorStop(0.5, GOLD);
    top.addColorStop(1, 'rgba(212, 175, 55, 0)');
    ctx.fillStyle = top;
    ctx.fillRect(0, 0, W, 2);
    ctx.fillRect(0, H - 2, W, 2);

    // خطوط داخلية خفيفة
    ctx.fillStyle = 'rgba(212, 175, 55, 0.25)';
    ctx.fillRect(0, 10, W, 1);
    ctx.fillRect(0, H - 11, W, 1);
}

function drawCorners(ctx) {
    const L = 60, T = 2.5, P = 28;
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = T;

    ctx.beginPath(); ctx.moveTo(P, P + L); ctx.lineTo(P, P); ctx.lineTo(P + L, P); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(W - P - L, P); ctx.lineTo(W - P, P); ctx.lineTo(W - P, P + L); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(P, H - P - L); ctx.lineTo(P, H - P); ctx.lineTo(P + L, H - P); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(W - P - L, H - P); ctx.lineTo(W - P, H - P); ctx.lineTo(W - P, H - P - L); ctx.stroke();

    // نقاط ذهبية في الزوايا
    ctx.fillStyle = GOLD_LIGHT;
    [[P, P], [W - P, P], [P, H - P], [W - P, H - P]].forEach(([x, y]) => {
        ctx.beginPath();
        ctx.arc(x, y, 4, 0, Math.PI * 2);
        ctx.fill();
    });

    // حلقات ذهبية صغيرة حول النقاط
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.4)';
    ctx.lineWidth = 1;
    [[P, P], [W - P, P], [P, H - P], [W - P, H - P]].forEach(([x, y]) => {
        ctx.beginPath();
        ctx.arc(x, y, 9, 0, Math.PI * 2);
        ctx.stroke();
    });
}

async function drawAvatar(ctx, member) {
    const AX = W / 2;
    const AY = 195;
    const AR = 85;

    // هالة خفيفة
    const halo = ctx.createRadialGradient(AX, AY, AR, AX, AY, AR + 40);
    halo.addColorStop(0, 'rgba(212, 175, 55, 0.15)');
    halo.addColorStop(1, 'rgba(212, 175, 55, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(AX, AY, AR + 40, 0, Math.PI * 2);
    ctx.fill();

    // حلقة خارجية
    ctx.beginPath();
    ctx.arc(AX, AY, AR + 14, 0, Math.PI * 2);
    ctx.strokeStyle = GOLD_DIM;
    ctx.lineWidth = 1;
    ctx.stroke();

    // حلقة ذهبية رئيسية
    ctx.beginPath();
    ctx.arc(AX, AY, AR + 7, 0, Math.PI * 2);
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 3;
    ctx.stroke();

    // الأفاتار
    ctx.save();
    ctx.beginPath();
    ctx.arc(AX, AY, AR, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    try {
        const url = member.user.displayAvatarURL({ extension: 'png', size: 512, forceStatic: true });
        const img = await loadImage(url);
        ctx.drawImage(img, AX - AR, AY - AR, AR * 2, AR * 2);
    } catch (e) {
        ctx.fillStyle = GOLD_DIM;
        ctx.fillRect(AX - AR, AY - AR, AR * 2, AR * 2);
        ctx.fillStyle = WHITE;
        ctx.font = 'bold 70px "Cairo", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText((member.user.username[0] || '?').toUpperCase(), AX, AY);
    }
    ctx.restore();

    // نقاط ذهبية صغيرة على الحلقة
    for (let i = 0; i < 8; i++) {
        const angle = (Math.PI / 4) * i;
        const px = AX + Math.cos(angle) * (AR + 7);
        const py = AY + Math.sin(angle) * (AR + 7);
        ctx.beginPath();
        ctx.arc(px, py, 2, 0, Math.PI * 2);
        ctx.fillStyle = GOLD_LIGHT;
        ctx.fill();
    }
}

function drawDivider(ctx, y, width = 320) {
    const startX = W / 2 - width / 2;
    const endX = W / 2 + width / 2;
    const grad = ctx.createLinearGradient(startX, y, endX, y);
    grad.addColorStop(0, 'rgba(212, 175, 55, 0)');
    grad.addColorStop(0.5, GOLD);
    grad.addColorStop(1, 'rgba(212, 175, 55, 0)');
    ctx.strokeStyle = grad;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(startX, y);
    ctx.lineTo(W / 2 - 10, y);
    ctx.moveTo(W / 2 + 10, y);
    ctx.lineTo(endX, y);
    ctx.stroke();

    // معين في المنتصف
    ctx.save();
    ctx.translate(W / 2, y);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = GOLD;
    ctx.fillRect(-3.5, -3.5, 7, 7);
    ctx.restore();
}

function drawNumberBox(ctx, member) {
    const boxW = 340;
    const boxH = 78;
    const boxX = W / 2 - boxW / 2;
    const boxY = 455;

    // خلفية الصندوق
    const bgGrad = ctx.createLinearGradient(boxX, boxY, boxX, boxY + boxH);
    bgGrad.addColorStop(0, 'rgba(212, 175, 55, 0.12)');
    bgGrad.addColorStop(1, 'rgba(212, 175, 55, 0.04)');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(boxX, boxY, boxW, boxH);

    // حدود ذهبية
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 2;
    ctx.strokeRect(boxX, boxY, boxW, boxH);

    // حدود داخلية خفيفة
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.3)';
    ctx.lineWidth = 1;
    ctx.strokeRect(boxX + 5, boxY + 5, boxW - 10, boxH - 10);

    // نقاط الزوايا
    ctx.fillStyle = GOLD_LIGHT;
    [
        [boxX, boxY],
        [boxX + boxW, boxY],
        [boxX, boxY + boxH],
        [boxX + boxW, boxY + boxH]
    ].forEach(([x, y]) => {
        ctx.beginPath();
        ctx.arc(x, y, 3, 0, Math.PI * 2);
        ctx.fill();
    });

    // فاصل عمودي
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(W / 2, boxY + 15);
    ctx.lineTo(W / 2, boxY + boxH - 15);
    ctx.stroke();

    // كلمة "رقم" يسار
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 22px "Cairo", "DejaVu Sans", sans-serif';
    ctx.fillStyle = GOLD;
    ctx.fillText('رقم', boxX + boxW / 4, boxY + boxH / 2 + 1);

    // الرقم يمين
    ctx.font = 'bold 38px "Cairo", "DejaVu Sans", sans-serif';
    ctx.fillStyle = GOLD_LIGHT;
    ctx.shadowColor = 'rgba(212, 175, 55, 0.6)';
    ctx.shadowBlur = 10;
    ctx.fillText(`#${member.guild.memberCount.toLocaleString('en-US')}`, boxX + (boxW * 3) / 4, boxY + boxH / 2 + 3);
    ctx.shadowBlur = 0;
}

function drawText(ctx, member) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // WELCOME
    ctx.font = 'bold 18px "Cairo", "DejaVu Sans", sans-serif';
    ctx.fillStyle = GOLD;
    ctx.letterSpacing = '10px';
    ctx.fillText('WELCOME', W / 2, 330);
    ctx.letterSpacing = '0px';

    // Divider
    drawDivider(ctx, 358);

    // Display Name
    const displayName = member.displayName || member.user.username;
    const shown = displayName.length > 18 ? displayName.slice(0, 18) + '...' : displayName;
    ctx.font = 'bold 52px "Cairo", "DejaVu Sans", sans-serif';
    ctx.fillStyle = WHITE;
    ctx.shadowColor = 'rgba(255, 255, 255, 0.15)';
    ctx.shadowBlur = 15;
    ctx.fillText(shown, W / 2, 408);
    ctx.shadowBlur = 0;

    // Number box
    drawNumberBox(ctx, member);
}

async function generateWelcomeCard(member) {
    const canvas = createCanvas(W, H);
    const ctx = canvas.getContext('2d');
    drawBackground(ctx);
    drawFrame(ctx);
    drawCorners(ctx);
    await drawAvatar(ctx, member);
    drawText(ctx, member);
    return canvas.toBuffer('image/png');
}

async function sendWelcome(member, channel) {
    try {
        const buf = await generateWelcomeCard(member);
        const attachment = new AttachmentBuilder(buf, { name: 'welcome.png' });
        const displayName = member.displayName || member.user.username;

        // رسالة واحدة - منشن + إيمبدين (صورة فوق، نص تحت)
        await channel.send({
            content: `<@${member.id}>`,
            embeds: [
                // إيمبد 1: الصورة فقط
                new EmbedBuilder()
                    .setColor(0x0a0a0a)
                    .setImage('attachment://welcome.png'),
                // إيمبد 2: النص تحت الصورة
                new EmbedBuilder()
                    .setColor(0x0a0a0a)
                    .setDescription(
                        `**منورنا والله يا ${displayName}**\n` +
                        `> انت العضو رقم **#${member.guild.memberCount.toLocaleString('en-US')}**`
                    )
            ],
            files: [attachment]
        });
    } catch (e) {
        console.error('Welcome error:', e.message);
    }
}

module.exports = { generateWelcomeCard, sendWelcome };
