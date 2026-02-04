import { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { z } from 'zod';
import { aiService } from '../services/ai.service';
import { multiPlatformService } from '../services/multi-platform.service';
import { PromptContext } from '../utils/prompts';

const prisma = new PrismaClient();

const createUpdateSchema = z.object({
    content: z.string().min(10),
    type: z.enum(['manual', 'github_commit', 'github_release', 'contract_deployment']).default('manual'),
    projectId: z.string().uuid(),
    generateContent: z.boolean().default(true),
    autoPost: z.boolean().optional().default(true) // Option to override auto-post settings
});

export class UpdateController {
    // Submit a new update
    async createUpdate(req: Request, res: Response) {
        try {
            const data = createUpdateSchema.parse(req.body);

            // 1. Save the update
            const update = await prisma.update.create({
                data: {
                    content: data.content,
                    type: data.type,
                    projectId: data.projectId,
                    source: 'manual'
                }
            });

            let generatedContent = [];
            let autoPostResults = null;

            // 2. Trigger Auto-Posting if project settings allow
            if (data.autoPost) {
                autoPostResults = await multiPlatformService.orchestrateAutoPost(data.projectId, update.id);
            }

            // 3. Trigger manual AI content generation if requested and not auto-posted
            // (or as extra variations)
            if (data.generateContent && !autoPostResults) {
                generatedContent = await UpdateController.triggerContentGeneration(update.id, data.projectId, data.content);
            }

            res.status(201).json({
                update,
                generatedContent,
                autoPostResults
            });
        } catch (error) {
            if (error instanceof z.ZodError) {
                return res.status(400).json({ error: error.errors });
            }
            console.error('Error creating update:', error);
            res.status(500).json({ error: 'Failed to create update' });
        }
    }

    // Helper to generate content from update
    static async triggerContentGeneration(updateId: string, projectId: string, content: string) {
        // Fetch project details for context
        const project = await prisma.project.findUnique({
            where: { id: projectId }
        });

        if (!project) return [];

        const context: PromptContext = {
            projectName: project.name,
            projectDescription: project.description || '',
            targetAudience: project.targetAudience || 'Web3 Developers',
            tone: project.tone || 'Professional',
            updateContent: content,
            updateType: 'manual',
            blockchain: project.blockchain || undefined
        };

        // Generate content types based on update
        // For MVP we generate a Casual Update and a Technical Thread
        const types = ['casual_update', 'technical_thread'];
        const generatedResults = [];

        for (const type of types) {
            const aiContent = await aiService.generateContent(type, context);

            // Save generated content
            for (const item of aiContent) {
                const isThread = Array.isArray(item) || (typeof item === 'string' && item.length > 280);

                const created = await prisma.generatedContent.create({
                    data: {
                        content: typeof item === 'string' ? item : JSON.stringify(item),
                        contentType: type,
                        platform: 'twitter',
                        isThread: false, // AI service returns array of strings usually, simplified here
                        threadParts: Array.isArray(item) ? item : [],
                        projectId,
                        updateId,
                        status: 'pending'
                    }
                });
                generatedResults.push(created);
            }
        }

        return generatedResults;
    }

    // Get updates for a project
    async getProjectUpdates(req: Request, res: Response) {
        try {
            const { projectId } = req.params;

            const updates = await prisma.update.findMany({
                where: { projectId },
                orderBy: { createdAt: 'desc' },
                include: {
                    generatedContent: true
                }
            });

            res.json(updates);
        } catch (error) {
            console.error('Error fetching updates:', error);
            res.status(500).json({ error: 'Failed to fetch updates' });
        }
    }
}

export const updateController = new UpdateController();
