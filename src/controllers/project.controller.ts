import { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { z } from 'zod';
import { encrypt } from '../utils/encryption';

const prisma = new PrismaClient();

// Validation schemas
const createProjectSchema = z.object({
    name: z.string().min(1),
    description: z.string().optional(),
    context: z.string().optional(),
    targetAudience: z.string().optional(),
    tone: z.string().optional(),
    website: z.string().url().optional().or(z.literal('')),
    blockchain: z.string().optional(),
    dailyInstructions: z.string().optional(),
    userId: z.string().uuid(), // In real app, get from auth token
});

const addSocialAccountSchema = z.object({
    platform: z.enum(['twitter', 'instagram', 'telegram']),
    username: z.string(),
    accessToken: z.string(),
    refreshToken: z.string().optional(),
});

const updateProjectSchema = z.object({
    name: z.string().min(1).optional(),
    description: z.string().optional(),
    context: z.string().optional(),
    targetAudience: z.string().optional(),
    tone: z.string().optional(),
    website: z.string().url().optional().or(z.literal('')).optional(),
    blockchain: z.string().optional(),
    autoPostEnabled: z.boolean().optional(),
    autoPostPlatforms: z.array(z.string()).optional(),
    autoPostContentTypes: z.array(z.string()).optional(),
    autoPostReviewRequired: z.boolean().optional(),
    dailyInstructions: z.string().optional(),
});

export class ProjectController {
    // Get all projects for a user
    async getProjects(req: Request, res: Response) {
        try {
            const userId = req.user?.id;

            if (!userId) {
                return res.status(401).json({ error: 'Authentication required' });
            }

            const projects = await prisma.project.findMany({
                where: { userId },
                include: {
                    _count: {
                        select: { updates: true, scheduledPosts: true }
                    }
                }
            });

            res.json({ projects });
        } catch (error) {
            console.error('Error fetching projects:', error);
            res.status(500).json({ error: 'Failed to fetch projects' });
        }
    }

    // Create a new project
    async createProject(req: Request, res: Response) {
        try {
            const userId = req.user?.id;
            if (!userId) {
                return res.status(401).json({ error: 'Authentication required' });
            }

            const data = createProjectSchema.omit({ userId: true }).parse(req.body);

            const project = await prisma.project.create({
                data: {
                    ...data,
                    userId,
                    agentMode: 'hybrid',
                    // Initialize AgentState for Agentic 3.0
                    agentState: {
                        create: {
                            coreMotivation: "Drive community engagement through high-context technical updates.",
                            personality: data.tone || "Professional and Builder-focused",
                        }
                    },
                    // Initialize default content pillars
                    contentPillars: {
                        create: [
                            { name: 'education', percentage: 40, description: 'Teaching Web3 concepts' },
                            { name: 'building', percentage: 30, description: 'Dev journey and updates' },
                            { name: 'ecosystem', percentage: 20, description: 'Industry commentary' },
                            { name: 'personal', percentage: 10, description: 'Founder story and learnings' }
                        ]
                    }
                } as any,
                include: {
                    contentPillars: true,
                    agentState: true
                } as any
            });

            res.status(201).json({ project });
        } catch (error) {
            if (error instanceof z.ZodError) {
                return res.status(400).json({ error: error.errors });
            }
            console.error('Error creating project:', error);
            res.status(500).json({ error: 'Failed to create project' });
        }
    }

    // Get single project
    async getProject(req: Request, res: Response) {
        try {
            const { id } = req.params;

            const project = await prisma.project.findUnique({
                where: { id },
                include: {
                    socialAccounts: {
                        select: { id: true, platform: true, username: true, isActive: true } // Exclude tokens
                    },
                    contentPillars: true,
                    _count: {
                        select: { updates: true, scheduledPosts: true, postHistory: true }
                    }
                }
            });

            if (!project) {
                return res.status(404).json({ error: 'Project not found' });
            }

            res.json(project);
        } catch (error) {
            console.error('Error fetching project:', error);
            res.status(500).json({ error: 'Failed to fetch project' });
        }
    }

    // Add social account
    async addSocialAccount(req: Request, res: Response) {
        try {
            const { id } = req.params;
            const data = addSocialAccountSchema.parse(req.body);

            const account = await prisma.socialAccount.create({
                data: {
                    platform: data.platform,
                    username: data.username,
                    accessToken: encrypt(data.accessToken),
                    refreshToken: data.refreshToken ? encrypt(data.refreshToken) : undefined,
                    projectId: id
                }
            });

            res.status(201).json({
                id: account.id,
                platform: account.platform,
                username: account.username
            });
        } catch (error) {
            if (error instanceof z.ZodError) {
                return res.status(400).json({ error: error.errors });
            }
            console.error('Error adding social account:', error);
            res.status(500).json({ error: 'Failed to add social account' });
        }
    }

    // Update project settings
    async updateProject(req: Request, res: Response) {
        try {
            const { id } = req.params;
            const data = updateProjectSchema.parse(req.body);

            const project = await prisma.project.update({
                where: { id },
                data: {
                    name: data.name,
                    description: data.description,
                    context: data.context,
                    targetAudience: data.targetAudience,
                    tone: data.tone,
                    website: data.website,
                    blockchain: data.blockchain,
                    autoPostEnabled: data.autoPostEnabled,
                    autoPostPlatforms: data.autoPostPlatforms,
                    autoPostContentTypes: data.autoPostContentTypes,
                    autoPostReviewRequired: data.autoPostReviewRequired,
                    dailyInstructions: data.dailyInstructions,
                }
            });

            res.json(project);
        } catch (error) {
            if (error instanceof z.ZodError) {
                return res.status(400).json({ error: error.errors });
            }
            console.error('Error updating project:', error);
            res.status(500).json({ error: 'Failed to update project' });
        }
    }
}

export const projectController = new ProjectController();
