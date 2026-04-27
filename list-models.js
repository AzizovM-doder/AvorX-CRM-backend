require('dotenv').config();
const https = require('https');

async function listModels() {
  const apiKey = process.env.GOOGLE_AI_API_KEY;
  const url = `https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`;

  https.get(url, (res) => {
    let data = '';
    res.on('data', (chunk) => { data += chunk; });
    res.on('end', () => {
      try {
        const json = JSON.parse(data);
        if (json.models) {
          console.log('Available Models:');
          console.log(JSON.stringify(json.models.map(m => m.name), null, 2));
        } else {
          console.log('No models found or error:', data);
        }
      } catch (e) {
        console.error('Parse Error:', e.message);
        console.log('Raw Data:', data);
      }
    });
  }).on('error', (err) => {
    console.error('Error:', err.message);
  });
}

listModels();
