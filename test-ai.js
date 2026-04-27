require('dotenv').config();
const { GoogleGenerativeAI } = require('@google/generative-ai');

async function listModels() {
  const apiKey = process.env.GOOGLE_AI_API_KEY;
  if (!apiKey) {
    console.error('GOOGLE_AI_API_KEY is missing');
    process.exit(1);
  }

  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    // There is no direct listModels in the high-level SDK, 
    // but we can try common names or use the low-level client if needed.
    // However, let's try 'gemini-1.5-flash-8b' or check the documentation.
    
    console.log('Testing models...');
    const models = ['gemini-1.5-flash', 'gemini-1.5-pro', 'gemini-pro', 'gemini-1.0-pro'];
    
    for (const modelName of models) {
      try {
        const model = genAI.getGenerativeModel({ model: modelName });
        const result = await model.generateContent('Hi');
        console.log(`✅ Model ${modelName} is working!`);
      } catch (e) {
        console.log(`❌ Model ${modelName} failed: ${e.message}`);
      }
    }
  } catch (err) {
    console.error('Fatal Error:', err);
  }
}

listModels();
