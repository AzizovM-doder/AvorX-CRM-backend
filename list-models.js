require('dotenv').config();
const { GoogleGenerativeAI } = require('@google/generative-ai');

async function listAllModels() {
  const apiKey = process.env.GOOGLE_AI_API_KEY;
  if (!apiKey) {
    console.error('GOOGLE_AI_API_KEY is missing in .env');
    process.exit(1);
  }

  try {
    // The high-level SDK doesn't have a listModels, so we use fetch directly to the Discovery API
    // Or we can try to use the vertex AI approach if applicable, but here it's the Generative AI SDK.
    // Actually, let's use the REST API directly to list models.
    const url = `https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`;
    const response = await fetch(url);
    const data = await response.json();

    if (data.error) {
      console.error('API Error:', data.error);
      return;
    }

    console.log('\n--- AVAILABLE MODELS ---');
    data.models.forEach(m => {
      console.log(`- ${m.name.replace('models/', '')} (${m.supportedGenerationMethods.join(', ')})`);
    });
    console.log('------------------------\n');
  } catch (err) {
    console.error('Fetch Error:', err);
  }
}

listAllModels();
