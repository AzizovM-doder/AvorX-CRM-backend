const { Telegraf } = require('telegraf');
const token = '8268349734:AAHqPpvtz0eBAZjNyKmlYTAVVy5GhYMwAok';
const bot = new Telegraf(token);

bot.start((ctx) => ctx.reply('Welcome'));
bot.help((ctx) => ctx.reply('Send me a sticker'));
bot.on('sticker', (ctx) => ctx.reply('👍'));
bot.hears('hi', (ctx) => ctx.reply('Hey there'));

console.log('Starting bot...');
bot.launch().then(() => console.log('Bot started!')).catch(err => console.error('Failed to start bot', err));

process.once('SIGINT', () => bot.stop('SIGINT'));
process.once('SIGTERM', () => bot.stop('SIGTERM'));
