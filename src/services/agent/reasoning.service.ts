import { PrismaClient } from '@prisma/client';
import { GoogleGenerativeAI } from '@google/generative-ai';
import config from '../../config';
import { addExecutionTask } from '../agent/queue.service';

const prisma = new PrismaClient();
const genAI = new GoogleGenerativeAI(config.gemini.apiKey);

export class ReasoningService {
    /**
     * Reason about an observation and decide if/what to post
     */
    async reason(observationId: string, projectId: string) {
        const project = await prisma.project.findUnique({
            where: { id: projectId },
            include: { agentState: true, contentPillars: true }
        }) as any;

        if (!project || project.agentMode === 'manual') return;

        const observation = await prisma.agentMemory.findUnique({
            where: { id: observationId }
        });

        if (!observation) return;

        console.log(`[ReasoningService] Reasoning about ${observation.type} for project ${project.name}`);

        // Construct the context for Gemini
        const prompt = this.constructReasoningPrompt(project, observation);

        try {
            const model = genAI.getGenerativeModel({
                model: config.gemini.model,
                generationConfig: { responseMimeType: "application/json" }
            });

            const result_raw = await model.generateContent({
                contents: [{ role: 'user', parts: [{ text: prompt }] }],
                systemInstruction: "You are the 'Brain' of an autonomous social media agent for a Web3 project. Your goal is to decide if an event is worth posting about and to craft the post. You MUST output valid JSON only."
            });

            const responseText = result_raw.response.text();
            const result = JSON.parse(responseText);

            if (result.shouldPost) {
                console.log(`[ReasoningService] Decided to POST about ${observation.type}`);

                // Store the decision in memory
                await prisma.agentMemory.create({
                    data: {
                        type: 'decision',
                        content: result,
                        importance: result.importance,
                        projectId: project.id
                    }
                });

                // Add to execution queue
                await addExecutionTask(result, project.id);
            } else {
                console.log(`[ReasoningService] Decided NOT to post. Reason: ${result.reason}`);
            }

        } catch (error) {
            console.error('[ReasoningService] Error during reasoning:', error);
        }
    }

    private constructReasoningPrompt(project: any, observation: any) {
        return `
        Project: ${project.name}
        Description: ${project.description}
        Tone: ${project.tone}
        Personality: ${project.agentState?.personality || 'Professional Developer'}
        Motivation: ${project.agentState?.coreMotivation || 'Build high-quality Web3 tools'}
        
        Recent Observation:
        Type: ${observation.type}
        Data: ${JSON.stringify(observation.content)}
        
        Task:
        1. Evaluate if this event is significant for our community.
        2. If significant, craft a post (or thread) for Twitter/Telegram.
        3. Determine if this should be posted immediately or scheduled.
        
        Return JSON format:
        {
            "shouldPost": boolean,
            "reason": "short explanation",
            "importance": 1-10,
            "platform": "twitter" | "telegram" | "both",
            "content": "The post text or array of tweets",
            "isThread": boolean,
            "contentType": "technical" | "announcement" | "casual"
        }
        `;
    }
}

export const reasoningService = new ReasoningService();
