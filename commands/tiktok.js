const axios = require('axios');

const UA = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    'Accept': 'application/json, text/plain, */*'
};

function extractTikTokUrl(text) {
    const m = (text || '').match(/https?:\/\/\S*tiktok\.com\/\S+/i);
    return m ? m[0] : null;
}

function getQuery(message) {
    const c = message.message?.ephemeralMessage?.message || message.message?.viewOnceMessage?.message || message.message;
    const text = (c?.conversation || c?.extendedTextMessage?.text || '').trim();
    return text.replace(/^\.\w+\s*/, '').trim();
}

// tikwm is tried on two hosts; returns the `data` object or throws
async function fetchTikTokInfo(url) {
    const hosts = ['https://www.tikwm.com/api/', 'https://tikwm.com/api/'];
    let lastErr = new Error('TikTok lookup failed');
    for (const host of hosts) {
        try {
            const { data } = await axios.get(`${host}?url=${encodeURIComponent(url)}&hd=1`, { timeout: 30000, headers: UA });
            if (data && data.code === 0 && data.data) return data.data;
            lastErr = new Error(data?.msg || 'No data');
        } catch (e) {
            lastErr = e;
        }
    }
    throw lastErr;
}

async function prepare(sock, from, msg, query, label) {
    const url = extractTikTokUrl(query);
    if (!query) {
        await sock.sendMessage(from, { text: `Usage: .${label} <TikTok link>` }, { quoted: msg });
        return null;
    }
    if (!url) {
        await sock.sendMessage(from, { text: '❌ That is not a valid TikTok link.' }, { quoted: msg });
        return null;
    }
    try { await sock.sendMessage(from, { react: { text: '📥', key: msg.key } }); } catch (e) {}
    return url;
}

async function fail(sock, from, msg, what) {
    await sock.sendMessage(from, {
        text: `❌ Could not fetch the ${what} right now. The post may be private or removed, or the server is busy. Please try again in a minute.`
    }, { quoted: msg });
}

// .tiktok <link> -> video (falls back to slideshow images for photo posts)
async function tiktokCommand(sock, from, msg) {
    const url = await prepare(sock, from, msg, getQuery(msg), 'tiktok');
    if (!url) return;
    try {
        const info = await fetchTikTokInfo(url);
        const caption = `🎬 ${info.title || 'TikTok video'}`;
        if (info.images && info.images.length) {
            for (const img of info.images.slice(0, 10)) {
                await sock.sendMessage(from, { image: { url: img } }, { quoted: msg });
            }
            if (info.music) await sock.sendMessage(from, { audio: { url: info.music }, mimetype: 'audio/mp4', ptt: false }, { quoted: msg });
            return;
        }
        const videoUrl = info.play || info.wmplay;
        if (!videoUrl) throw new Error('no video url');
        await sock.sendMessage(from, { video: { url: videoUrl }, caption }, { quoted: msg });
    } catch (e) {
        console.error('tiktok error:', e.message);
        await fail(sock, from, msg, 'TikTok video');
    }
}

// .tiktokphoto <link> -> photo slideshow only
async function tiktokPhotoCommand(sock, from, msg) {
    const url = await prepare(sock, from, msg, getQuery(msg), 'tiktokphoto');
    if (!url) return;
    try {
        const info = await fetchTikTokInfo(url);
        if (!info.images || !info.images.length) {
            return await sock.sendMessage(from, { text: '❌ This link is a video, not a photo post. Use .tiktok instead.' }, { quoted: msg });
        }
        for (const img of info.images.slice(0, 10)) {
            await sock.sendMessage(from, { image: { url: img }, caption: `🖼️ ${info.title || 'TikTok photo'}` }, { quoted: msg });
        }
    } catch (e) {
        console.error('tiktokphoto error:', e.message);
        await fail(sock, from, msg, 'TikTok photos');
    }
}

// .tiktokmusic <link> -> the audio track of a TikTok
async function tiktokMusicCommand(sock, from, msg) {
    const url = await prepare(sock, from, msg, getQuery(msg), 'tiktokmusic');
    if (!url) return;
    try {
        const info = await fetchTikTokInfo(url);
        if (!info.music) throw new Error('no music url');
        const name = (info.music_info?.title || info.title || 'tiktok-audio').replace(/[^\w\s-]/g, '').trim().slice(0, 60) || 'tiktok-audio';
        await sock.sendMessage(from, { audio: { url: info.music }, mimetype: 'audio/mpeg', fileName: `${name}.mp3`, ptt: false }, { quoted: msg });
    } catch (e) {
        console.error('tiktokmusic error:', e.message);
        await fail(sock, from, msg, 'TikTok audio');
    }
}

module.exports = { tiktokCommand, tiktokPhotoCommand, tiktokMusicCommand };
