const crypto = require('crypto');
const { ENC_KEY } = require('../config');

function encrypt(text) {
    if (!text) return '';
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv('aes-256-cbc', ENC_KEY, iv);
    return iv.toString('hex') + ':' + Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]).toString('hex');
}

function decrypt(text) {
    if (!text || !text.includes(':')) return '';
    try {
        const [iv, data] = text.split(':');
        const decipher = crypto.createDecipheriv('aes-256-cbc', ENC_KEY, Buffer.from(iv, 'hex'));
        return Buffer.concat([decipher.update(Buffer.from(data, 'hex')), decipher.final()]).toString('utf8');
    } catch { return ''; }
}

module.exports = { encrypt, decrypt };
