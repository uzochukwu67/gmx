import { Request, Response } from 'express';
import { githubService } from '../services/github.service';
import { githubSensor } from '../services/sensors/github.sensor';
import { z } from 'zod';
import crypto from 'crypto';
import config from '../config';

// Validation schemas
const connectRepoSchema = z.object({
    projectId: z.string().uuid(),
    repoFullName: z.string().regex(/^[\w-]+\/[\w-]+$/),
});

const syncCommitsSchema = z.object({
    generateUpdate: z.boolean().optional().default(false),
});

export class GitHubController {
    /**
     * List user's GitHub repositories
     */
    async listRepositories(req: Request, res: Response) {
        try {
            const repositories = await githubService.getUserRepositories(req.user!.id);
            res.json({ repositories });
        } catch (error: any) {
            console.error('Error listing repositories:', error);
            res.status(500).json({ error: error.message || 'Failed to list repositories' });
        }
    }

    /**
     * Connect repository to project
     */
    async connectRepository(req: Request, res: Response) {
        try {
            const data = connectRepoSchema.parse(req.body);
            const repository = await githubService.connectRepository(
                data.projectId,
                data.repoFullName,
                req.user!.id
            );

            res.json({
                message: 'Repository connected successfully',
                repository,
            });
        } catch (error: any) {
            console.error('Error connecting repository:', error);
            if (error instanceof z.ZodError) {
                return res.status(400).json({ error: 'Invalid request data', details: error.errors });
            }
            res.status(500).json({ error: error.message || 'Failed to connect repository' });
        }
    }

    /**
     * Disconnect repository from project
     */
    async disconnectRepository(req: Request, res: Response) {
        try {
            const { projectId } = req.params;
            await githubService.disconnectRepository(projectId, req.user!.id);

            res.json({ message: 'Repository disconnected successfully' });
        } catch (error: any) {
            console.error('Error disconnecting repository:', error);
            res.status(500).json({ error: error.message || 'Failed to disconnect repository' });
        }
    }

    /**
     * Sync commits from GitHub
     */
    async syncCommits(req: Request, res: Response) {
        try {
            const { projectId } = req.params;
            const { generateUpdate } = syncCommitsSchema.parse(req.body);

            const commits = await githubService.syncCommits(projectId, req.user!.id);

            let update = null;
            if (generateUpdate && commits.length > 0) {
                // Filter out commits that should be skipped
                const validCommits = commits.filter(
                    (commit) => !githubService.shouldSkipCommit(commit.message)
                );

                if (validCommits.length > 0) {
                    update = await githubService.generateUpdateFromCommits(validCommits, projectId);
                }
            }

            res.json({
                message: 'Commits synced successfully',
                commits,
                synced: commits.length,
                update: update ? { id: update.id, content: update.content } : null,
            });
        } catch (error: any) {
            console.error('Error syncing commits:', error);
            res.status(500).json({ error: error.message || 'Failed to sync commits' });
        }
    }

    /**
     * Get commits for a project
     */
    async getCommits(req: Request, res: Response) {
        try {
            const { projectId } = req.params;
            const limit = req.query.limit ? parseInt(req.query.limit as string) : 50;

            const commits = await githubService.getCommits(projectId, req.user!.id, limit);

            res.json({ commits, total: commits.length });
        } catch (error: any) {
            console.error('Error getting commits:', error);
            res.status(500).json({ error: error.message || 'Failed to get commits' });
        }
    }

    /**
     * Install webhook for repository
     */
    async installWebhook(req: Request, res: Response) {
        try {
            const { projectId } = req.params;
            const webhookUrl = `${req.protocol}://${req.get('host')}/api/github/webhook`;

            const webhook = await githubService.installWebhook(
                projectId,
                req.user!.id,
                webhookUrl
            );

            res.json({
                message: 'Webhook installed successfully',
                webhook: {
                    id: webhook.id,
                    url: webhook.config.url,
                    events: webhook.events,
                },
            });
        } catch (error: any) {
            console.error('Error installing webhook:', error);
            res.status(500).json({ error: error.message || 'Failed to install webhook' });
        }
    }

    /**
     * Uninstall webhook
     */
    async uninstallWebhook(req: Request, res: Response) {
        try {
            const { projectId } = req.params;
            await githubService.uninstallWebhook(projectId, req.user!.id);

            res.json({ message: 'Webhook uninstalled successfully' });
        } catch (error: any) {
            console.error('Error uninstalling webhook:', error);
            res.status(500).json({ error: error.message || 'Failed to uninstall webhook' });
        }
    }

    /**
     * Handle GitHub webhook events
     */
    async handleWebhook(req: Request, res: Response) {
        try {
            const signature = req.headers['x-hub-signature-256'] as string;
            const event = req.headers['x-github-event'] as string;

            // Verify webhook signature
            if (!this.verifyWebhookSignature(JSON.stringify(req.body), signature)) {
                return res.status(401).json({ error: 'Invalid signature' });
            }

            // Handle different events via the sensor (Autonomous Mode)
            await githubSensor.handleWebhook(event, req.body);

            // Legacy manual handlers (kept for compatibility)
            if (event === 'push') {
                await this.handlePushEvent(req.body);
            } else if (event === 'release') {
                await this.handleReleaseEvent(req.body);
            }

            res.status(200).send('OK');
        } catch (error: any) {
            console.error('Error handling webhook:', error);
            res.status(500).json({ error: 'Failed to process webhook' });
        }
    }

    /**
     * Verify webhook signature
     */
    private verifyWebhookSignature(payload: string, signature: string): boolean {
        if (!signature || !config.github.webhookSecret) {
            return false;
        }

        const hmac = crypto.createHmac('sha256', config.github.webhookSecret);
        const digest = 'sha256=' + hmac.update(payload).digest('hex');

        return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(digest));
    }

    /**
     * Handle push event
     */
    private async handlePushEvent(payload: any) {
        const repoFullName = payload.repository.full_name;

        // Find project with this repository
        const { PrismaClient } = await import('@prisma/client');
        const prisma = new PrismaClient();

        const project = await prisma.project.findFirst({
            where: { githubRepo: repoFullName },
        });

        if (!project) {
            console.log(`No project found for repository: ${repoFullName}`);
            return;
        }

        // Trigger commit sync
        // Note: We need the user ID, which we can get from the project
        console.log(`Push event received for project: ${project.id}`);
        // In a real implementation, you might queue this for background processing
    }

    /**
     * Handle release event
     */
    private async handleReleaseEvent(payload: any) {
        const repoFullName = payload.repository.full_name;
        const release = payload.release;

        console.log(`Release event: ${release.tag_name} for ${repoFullName}`);
        // Implement release announcement logic here
    }
}

export const githubController = new GitHubController();
