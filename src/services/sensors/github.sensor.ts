import { addObservation } from '../agent/queue.service';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export class GitHubSensor {
    /**
     * Handle incoming GitHub webhook events
     */
    async handleWebhook(event: string, payload: any) {
        console.log(`[GitHubSensor] Received event: ${event}`);

        if (event === 'push') {
            await this.handlePush(payload);
        } else if (event === 'pull_request' && payload.action === 'closed' && payload.pull_request.merged) {
            await this.handlePRMerged(payload);
        }
    }

    private async handlePush(payload: any) {
        const repoId = payload.repository.id;
        const project = await prisma.project.findFirst({
            where: { githubRepoId: repoId } as any
        }) as any;

        if (!project) return;

        const commits = payload.commits.map((c: any) => ({
            sha: c.id,
            message: c.message,
            author: c.author.name,
            url: c.url,
            timestamp: c.timestamp
        }));

        // Add to observation queue
        await addObservation('github_push', {
            repoName: payload.repository.full_name,
            commits,
            ref: payload.ref
        }, project.id);
    }

    private async handlePRMerged(payload: any) {
        const repoId = payload.repository.id;
        const project = await prisma.project.findFirst({
            where: { githubRepoId: repoId } as any
        }) as any;

        if (!project) return;

        const pr = payload.pull_request;

        // Add to observation queue
        await addObservation('github_pr_merged', {
            number: pr.number,
            title: pr.title,
            body: pr.body,
            url: pr.html_url,
            author: pr.user.login,
            base: pr.base.ref,
            head: pr.head.ref,
            mergedAt: pr.merged_at
        }, project.id);
    }
}

export const githubSensor = new GitHubSensor();
