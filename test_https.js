const https = require('https');
const token = '8268349734:AAHqPpvtz0eBAZjNyKmlYTAVVy5GhYMwAok';
const url = `https://api.telegram.org/bot${token}/getMe`;

console.log('Testing HTTPS connection to Telegram...');

https.get(url, (res) => {
  console.log('Status Code:', res.statusCode);
  let data = '';
  res.on('data', (chunk) => { data += chunk; });
  res.on('end', () => {
    console.log('Response Body:', data);
    process.exit(0);
  });
}).on('error', (err) => {
  console.error('HTTPS Error:', err.message);
  process.exit(1);
});
