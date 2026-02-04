import Anthropic from '@anthropic-ai/sdk';
import { GoogleGenerativeAI } from '@google/generative-ai';
import config from '../config';
import {
    getPromptForContentType,
    PromptContext
} from '../utils/prompts';

const anthropic = new Anthropic({
    apiKey: config.anthropic.apiKey,
});

const genAI = new GoogleGenerativeAI(config.gemini.apiKey);

export class AIService {
    /**
     * Generate social media content using Gemini or Claude
     */
    async generateContent(
        contentType: string,
        context: PromptContext,
        model: string = config.gemini.model // Default to Gemini
    ): Promise<string[]> {
        try {
            const prompt = getPromptForContentType(contentType, context);

            let contentText = '';

            if (model.startsWith('gemini')) {
                const geminiModel = genAI.getGenerativeModel({
                    model,
                    generationConfig: { responseMimeType: "application/json" }
                });

                const result = await geminiModel.generateContent({
                    contents: [{ role: 'user', parts: [{ text: prompt }] }],
                    systemInstruction: "You are a helpful social media assistant for Web3 developers. You always output valid JSON arrays of strings."
                });

                contentText = result.response.text();
            } else {
                const response = await anthropic.messages.create({
                    model,
                    max_tokens: 1024,
                    temperature: 0.7,
                    system: "You are a helpful social media assistant for Web3 developers. You always output valid JSON arrays.",
                    messages: [
                        {
                            role: 'user',
                            content: prompt,
                        },
                    ],
                });
                contentText = (response.content[0] as any).text;
            }

            // Clean up potential markdown blocks
            const cleanJson = contentText.replace(/```json/g, '').replace(/```/g, '').trim();

            try {
                const parsedContent = JSON.parse(cleanJson);
                if (Array.isArray(parsedContent)) {
                    return parsedContent;
                }
                return [cleanJson];
            } catch (e) {
                console.warn('Failed to parse JSON content from AI, returning raw text', e);
                return [cleanJson];
            }
        } catch (error) {
            console.error('Error generating content:', error);
            throw error;
        }
    }

    /**
     * Generate multiple variations of content
     */
    async generateVariations(
        contentType: string,
        context: PromptContext,
        count: number = 3
    ): Promise<string[][]> {
        const variations: string[][] = [];

        // For MVP we just call it sequentially, in production we'd parallelize
        for (let i = 0; i < count; i++) {
            const content = await this.generateContent(contentType, context);
            variations.push(content);
        }

        return variations;
    }
}

export const aiService = new AIService();
