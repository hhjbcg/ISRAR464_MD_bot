// Commands that need no external API, so they keep working.
const reply = (sock, from, msg, text) => sock.sendMessage(from, { text }, { quoted: msg });

const EIGHT_BALL = [
    'It is certain.', 'Without a doubt.', 'Yes, definitely.', 'You may rely on it.',
    'Most likely.', 'Outlook good.', 'Signs point to yes.', 'Reply hazy, try again.',
    'Ask again later.', 'Better not tell you now.', 'Cannot predict now.',
    'Don\'t count on it.', 'My reply is no.', 'Outlook not so good.', 'Very doubtful.'
];

const fun = {
    time: async (sock, from, msg) => {
        const tz = process.env.BOT_TIMEZONE || 'UTC';
        const now = new Date().toLocaleString('en-GB', { timeZone: tz, dateStyle: 'full', timeStyle: 'medium' });
        await reply(sock, from, msg, `🕒 *${now}*\n_Timezone: ${tz}_`);
    },

    calc: async (sock, from, msg, q) => {
        if (!q) return reply(sock, from, msg, 'Usage: .calc 2+2*5   (supports + - * / % ^ and brackets)');
        const expr = q.replace(/×/g, '*').replace(/÷/g, '/').replace(/\^/g, '**');
        if (expr.length > 100 || !/^[\d\s+\-*\/().%]+$/.test(expr)) {
            return reply(sock, from, msg, '❌ Only numbers and + - * / % ^ ( ) are allowed.');
        }
        try {
            const result = Function(`"use strict"; return (${expr});`)();
            if (typeof result !== 'number' || !isFinite(result)) throw new Error('bad');
            await reply(sock, from, msg, `🧮 ${q} = *${result}*`);
        } catch (e) {
            await reply(sock, from, msg, '❌ Invalid expression.');
        }
    },

    coinflip: async (sock, from, msg) => {
        await reply(sock, from, msg, `🪙 ${Math.random() < 0.5 ? 'Heads' : 'Tails'}!`);
    },

    dice: async (sock, from, msg, q) => {
        const sides = Math.min(Math.max(parseInt(q, 10) || 6, 2), 1000);
        await reply(sock, from, msg, `🎲 You rolled a *${Math.floor(Math.random() * sides) + 1}* (d${sides})`);
    },

    eightball: async (sock, from, msg, q) => {
        if (!q) return reply(sock, from, msg, 'Usage: .8ball will I pass my exam?');
        await reply(sock, from, msg, `🎱 ${EIGHT_BALL[Math.floor(Math.random() * EIGHT_BALL.length)]}`);
    },

    reverse: async (sock, from, msg, q) => {
        if (!q) return reply(sock, from, msg, 'Usage: .reverse your text');
        await reply(sock, from, msg, [...q].reverse().join(''));
    },

    wordcount: async (sock, from, msg, q) => {
        if (!q) return reply(sock, from, msg, 'Usage: .wc your text here');
        const words = q.split(/\s+/).filter(Boolean).length;
        await reply(sock, from, msg, `📝 Words: *${words}*\n🔤 Characters: *${q.length}*`);
    }
};

module.exports = fun;
