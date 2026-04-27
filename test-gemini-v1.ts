
import { GoogleGenerativeAI } from "@google/generative-ai";
import * as dotenv from "dotenv";

dotenv.config();

async function test() {
  const apiKey = process.env.GOOGLE_AI_API_KEY;
  if (!apiKey) {
    console.error("API Key missing in .env");
    return;
  }

  // Try v1 instead of v1beta
  console.log("Testing with v1 API...");
  const genAI = new GoogleGenerativeAI(apiKey);
  
  try {
    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" }, { apiVersion: 'v1' });
    const result = await model.generateContent("Hi");
    console.log("Success with v1 gemini-1.5-flash:", result.response.text());
  } catch (err) {
    console.error("Failed with v1 gemini-1.5-flash:", err.message);
  }

  try {
    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
    const result = await model.generateContent("Hi");
    console.log("Success with v1beta gemini-1.5-flash:", result.response.text());
  } catch (err) {
    console.error("Failed with v1beta gemini-1.5-flash:", err.message);
  }
}

test();
