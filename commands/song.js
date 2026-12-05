const axios = require('axios');
const yts = require('yt-search');
const { toAudio } = require('../lib/converter');

const UA = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    'Accept': '*/*'
};
const YT_RE = /(youtube\.com|youtu\.be)/i;
const MIN_AUDIO_BYTES = 20000; // anything smaller is an error page, not audio

// Each source returns { link, title } or throws. Tried in order until one works.
const sources = [
    {
        name: 'EliteProTech',
        get: async (u) => {
            const { data } = await axios.get(`https://eliteprotech-apis.zone.id/ytdown?url=${encodeURIComponent(u)}&format=mp3`, { timeout: 60000, headers: UA });
            if (data?.success && data.downloadURL) return { link: data.downloadURL, title: data.title };
            throw new Error('no link');
        }
    },
    {
        name: 'Yupra',
        get: async (u) => {
            const { data } = await axios.get(`https://api.yupra.my.id/api/downloader/ytmp3?url=${encodeURIComponent(u)}`, { timeout: 60000, headers: UA });
            if (data?.success && data.data?.download_url) return { link: data.data.download_url, title: data.data.title };
            throw new Error('no link');
        }
    },
    {
        name: 'Okatsu',
        get: async (u) => {
            const { data } = await axios.get(`https://okatsu-rolezapiiz.vercel.app/downloader/ytmp3?url=${encodeURIComponent(u)}`, { timeout: 60000, headers: UA });
            if (data?.dl) return { link: data.dl, title: data.title };
            throw new Error('no link');
        }
    },
    {
        name: 'Vreden',
        get: async (u) => {
            const { data } = await axios.get(`https://api.vreden.my.id/api/ytmp3?url=${encodeURIComponent(u)}`, { timeout: 60000, headers: UA });
            if (data?.status && data.result?.download?.url) return { link: data.result.download.url, title: data.result.metadata?.title };
            throw new Error('no link');
        }
    }
];

function detectExt(buf) {
    if (buf.length < 12) return 'mp3';
    if (buf.toString('ascii', 0, 3) === 'ID3' || (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0)) return 'mp3';
    if (buf.toString('ascii', 4, 8) === 'ftyp') return 'm4a';
    if (buf.toString('ascii', 0, 4) === 'OggS') return 'ogg';
    if (buf.toString('ascii', 0, 4) === 'RIFF') return 'wav';
    if (buf.readUInt32BE(0) === 0x1a45dfa3) return 'webm';
    return 'mp3';
}

async function fetchAudio(link) {
    const res = await axios.get(link, { responseType: 'arraybuffer', timeout: 120000, headers: UA, maxContentLength: 60 * 1024 * 1024 });
    const buf = Buffer.from(res.data);
    if (buf.length < MIN_AUDIO_BYTES) throw new Error('file too small');
    return buf;
}

function getQuery(message) {
    const c = message.message?.ephemeralMessage?.message || message.message?.viewOnceMessage?.message || message.message;
    const text = (c?.conversation || c?.extendedTextMessage?.text || '').trim();
    return text.replace(/^\.(song|music|play)\s*/i, '').trim();
}

async function songCommand(sock, chatId, message) {
    const query = getQuery(message);
    if (!query) {
        return sock.sendMessage(chatId, { text: 'Usage: .song <song name or YouTube link>' }, { quoted: message });
    }

    try { await sock.sendMessage(chatId, { react: { text: '📥', key: message.key } }); } catch (e) {}

    try {
        let video;
        if (YT_RE.test(query)) {
            video = { url: query, title: 'YouTube Audio' };
        } else {
            const search = await yts(query);
            if (!search?.videos?.length) {
                return sock.sendMessage(chatId, { text: '❌ No results found for that song.' }, { quoted: message });
            }
            video = search.videos[0];
        }

        if (video.thumbnail) {
            await sock.sendMessage(chatId, {
                image: { url: video.thumbnail },
                caption: `🎵 Downloading: *${video.title}*\n⏱ Duration: ${video.timestamp || 'N/A'}`
            }, { quoted: message }).catch(() => {});
        }

        let audio = null;
        let title = video.title;
        for (const src of sources) {
            try {
                const info = await src.get(video.url);
                audio = await fetchAudio(info.link);
                title = info.title || title;
                break;
            } catch (e) {
                console.log(`[song] ${src.name} failed: ${e.message}`);
            }
        }

        if (!audio) {
            return sock.sendMessage(chatId, { text: '❌ Could not get this song right now. Please try again in a few minutes or send a different song.' }, { quoted: message });
        }

        const ext = detectExt(audio);
        if (ext !== 'mp3') {
            try { audio = await toAudio(audio, ext); } catch (e) { console.log('[song] convert failed:', e.message); }
        }

        const fileName = (title || 'song').replace(/[^\w\s-]/g, '').trim().slice(0, 60) || 'song';
        await sock.sendMessage(chatId, {
            audio,
            mimetype: 'audio/mpeg',
            fileName: `${fileName}.mp3`,
            ptt: false
        }, { quoted: message });
    } catch (err) {
        console.error('Song command error:', err.message);
        await sock.sendMessage(chatId, { text: '❌ Could not send this song right now. Please try again shortly.' }, { quoted: message });
    }
}

module.exports = songCommand;
