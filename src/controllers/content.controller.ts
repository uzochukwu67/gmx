import { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { multiPlatformService } from '../services/multi-platform.service';

const prisma = new PrismaClient();

export class ContentController {
    // Get all generated content for the authenticated user
    async getAllContent(req: Request, res: Response) {
        try {
            const userId = req.user?.id as string;
            const status = req.query.status as string | undefined;

            const where: any = {
                project: {
                    userId
                }
            };
            if (status) where.status = status;

            const content = await prisma.generatedContent.findMany({
                where,
                orderBy: { createdAt: 'desc' },
                include: {
                    update: true,
                    project: {
                        select: { name: true }
                    }
                }
            });

            return res.json({ content });
        } catch (error) {
            console.error('Error fetching all content:', error);
            return res.status(500).json({ error: 'Failed to fetch content' });
        }
    }

    // Get generated content for a project
    async getProjectContent(req: Request, res: Response) {
        try {
            const { projectId } = req.params;
            const { status } = req.query;
            const userId = req.user?.id as string;

            if (!projectId) {
                return res.status(400).json({ error: 'Project ID is required' });
            }

            // Verify project ownership
            const project = await prisma.project.findFirst({
                where: {
                    id: projectId,
                    userId
                }
            });

            if (!project) {
                return res.status(404).json({ error: 'Project not found' });
            }

            const where: any = { projectId };
            if (status && typeof status === 'string') where.status = status;

            const content = await prisma.generatedContent.findMany({
                where,
                orderBy: { createdAt: 'desc' },
                include: {
                    update: true
                }
            });

            return res.json({ content });
        } catch (error) {
            console.error('Error fetching content:', error);
            return res.status(500).json({ error: 'Failed to fetch content' });
        }
    }

    // Approve content (and optionally post immediately)
    async approveContent(req: Request, res: Response) {
        try {
            const { id } = req.params;
            const { postImmediately } = req.body;

            const content = await prisma.generatedContent.findUnique({
                where: { id },
                include: { project: true }
            }) as any;

            if (!content || (req.user && content.project?.userId !== req.user.id)) {
                return res.status(404).json({ error: 'Content not found' });
            }

            // Update status to approved
            const updatedContent = await prisma.generatedContent.update({
                where: { id },
                data: { status: 'approved' }
            });

            // If post immediately, trigger posting
            if (postImmediately) {
                try {
                    const postResult = await multiPlatformService.postContent(id);
                    return res.json({
                        message: 'Content approved and posted',
                        content: { ...updatedContent, status: 'posted' },
                        postResult
                    });
                } catch (error: any) {
                    console.error(`Failed to post content ${id}:`, error);
                    return res.status(500).json({
                        message: 'Content approved but posting failed',
                        error: error.message,
                        content: updatedContent
                    });
                }
            }

            // If just approved (to be scheduled later)
            res.json({ message: 'Content approved', content: updatedContent });
        } catch (error) {
            console.error('Error approving content:', error);
            res.status(500).json({ error: 'Failed to approve content' });
        }
    }

    // Delete/Reject content
    async deleteContent(req: Request, res: Response) {
        try {
            const { id } = req.params;
            const userId = req.user?.id;

            const content = await prisma.generatedContent.findUnique({
                where: { id },
                include: { project: true }
            }) as any;

            if (!content || (userId && content.project?.userId !== userId)) {
                return res.status(404).json({ error: 'Content not found' });
            }

            await prisma.generatedContent.update({
                where: { id },
                data: { status: 'rejected' }
            });

            // Or actually delete: await prisma.generatedContent.delete({ where: { id } });

            return res.json({ message: 'Content rejected' });
        } catch (error) {
            console.error('Error deleting content:', error);
            return res.status(500).json({ error: 'Failed to reject content' });
        }
    }
}

export const contentController = new ContentController();
