import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GoogleGenerativeAI } from '@google/generative-ai';
import OpenAI from 'openai';

export enum AIProvider {
  GOOGLE = 'google',
  OPENROUTER = 'openrouter',
}

@Injectable()
export class MultiModelAIService {
  private readonly logger = new Logger(MultiModelAIService.name);
  private genAI: GoogleGenerativeAI;
  private openRouter: OpenAI;

  constructor(private configService: ConfigService) {
    const googleKey = this.configService.get<string>('GOOGLE_AI_API_KEY');
    const openRouterKey = this.configService.get<string>('OPENROUTER_API_KEY');

    if (googleKey) {
      this.genAI = new GoogleGenerativeAI(googleKey);
    }

    if (openRouterKey) {
      this.openRouter = new OpenAI({
        baseURL: 'https://openrouter.ai/api/v1',
        apiKey: openRouterKey,
        defaultHeaders: {
          'HTTP-Referer': 'https://avorx-crm.com', // Optional, for OpenRouter rankings
          'X-Title': 'AvorX CRM',
        },
      });
    }
  }

  /**
   * Generates content using the best available provider and model.
   * Implements fallback logic: Gemini -> OpenRouter (Llama) -> DeepSeek.
   */
  async generateContent(prompt: string, options: { model?: string; provider?: AIProvider } = {}) {
    const { provider = AIProvider.GOOGLE, model } = options;

    try {
      if (provider === AIProvider.GOOGLE && this.genAI) {
        const geminiModel = this.genAI.getGenerativeModel({ model: model || 'gemini-1.5-pro' });
        const result = await geminiModel.generateContent(prompt);
        return result.response.text().trim();
      }

      if (this.openRouter) {
        const response = await this.openRouter.chat.completions.create({
          model: model || 'meta-llama/llama-3.1-405b-instruct',
          messages: [{ role: 'user', content: prompt }],
        });
        return response.choices[0].message.content?.trim() || '';
      }

      throw new Error('No AI provider available');
    } catch (error) {
      this.logger.warn(`AI Provider ${provider} failed: ${error.message}. Attempting fallback...`);
      
      // Fallback to OpenRouter (Llama) if Gemini fails
      if (provider === AIProvider.GOOGLE && this.openRouter) {
        return this.generateContent(prompt, { provider: AIProvider.OPENROUTER, model: 'meta-llama/llama-3.1-70b-instruct' });
      }

      throw error;
    }
  }

  /**
   * Generates content from audio data (voice messages).
   */
  async generateFromAudio(audioBuffer: Buffer, mimeType: string, prompt: string) {
    if (!this.genAI) throw new Error('Google AI not configured for audio processing');

    try {
      const model = this.genAI.getGenerativeModel({ model: 'gemini-1.5-pro' });
      const result = await model.generateContent([
        prompt,
        {
          inlineData: {
            data: audioBuffer.toString('base64'),
            mimeType: mimeType,
          },
        },
      ]);
      return result.response.text().trim();
    } catch (error) {
      this.logger.error(`Audio Processing Error: ${error.message}`);
      throw error;
    }
  }

  /**
   * For chat sessions with history
   */
  async chat(messages: { role: 'user' | 'assistant' | 'system'; content: string }[], options: { model?: string } = {}) {
    if (this.openRouter) {
      try {
        const response = await this.openRouter.chat.completions.create({
          model: options.model || 'anthropic/claude-3.5-sonnet',
          messages: messages as any,
        });
        return response.choices[0].message.content?.trim() || '';
      } catch (error) {
        this.logger.error(`OpenRouter Chat Error: ${error.message}`);
        throw error;
      }
    }

    // Fallback to Gemini if OpenRouter is not configured or fails
    if (this.genAI) {
      const model = this.genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
      const lastMessage = messages[messages.length - 1].content;
      const result = await model.generateContent(lastMessage);
      return result.response.text().trim();
    }

    throw new Error('No AI providers configured for chat.');
  }

  /**
   * Streaming chat version
   */
  async *streamChat(messages: { role: 'user' | 'assistant' | 'system'; content: string }[], options: { model?: string } = {}) {
    const modelsToTry = [
      options.model,
      'meta-llama/llama-3.1-405b-instruct',
      'anthropic/claude-3.5-sonnet',
      'meta-llama/llama-3.1-70b-instruct',
      'google/gemini-pro-1.5',
    ].filter(Boolean) as string[];

    // Remove duplicates while preserving order
    const uniqueModels = [...new Set(modelsToTry)];

    if (this.openRouter) {
      for (const model of uniqueModels) {
        // Skip Gemini models for OpenRouter provider logic
        if (model.includes('gemini')) continue;

        try {
          const stream = await this.openRouter.chat.completions.create({
            model: model,
            messages: messages as any,
            stream: true,
          });

          // Send model info as the first chunk
          yield `[MODEL:${model.split('/')[1]?.toUpperCase() || model}]`;

          for await (const chunk of stream) {
            const content = chunk.choices[0]?.delta?.content || '';
            if (content) yield content;
          }
          return; // Success, stop trying other models
        } catch (error) {
          this.logger.warn(`OpenRouter model ${model} failed: ${error.message}. Trying next...`);
        }
      }
    }

    // Ultimate fallback to Gemini 1.5 Pro
    if (this.genAI) {
      try {
        const model = this.genAI.getGenerativeModel({ model: 'gemini-1.5-pro' });
        
        yield `[MODEL:GEMINI-1.5-PRO]`;

        const lastMessage = messages[messages.length - 1].content;
        const result = await model.generateContentStream(lastMessage);

        for await (const chunk of result.stream) {
          const chunkText = chunk.text();
          if (chunkText) yield chunkText;
        }
      } catch (error) {
        this.logger.error(`Ultimate Gemini Fallback failed: ${error.message}`);
        yield 'Хатогӣ: Ҳамаи моделҳои AI айни замон дастнорасанд. Лутфан калиди API-ро тафтиш кунед.';
      }
    }
  }
}
