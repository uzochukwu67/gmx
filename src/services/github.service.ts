import { Octokit } from '@octokit/rest';
import { PrismaClient } from '@prisma/client';
import { decrypt } from '../utils/encryption';

const prisma = new PrismaClient();

interface CommitData {
    sha: string;
    message: string;
    author: string;
    authorEmail?: string;
    committedAt: Date;
    url: string;
    additions: number;
    deletions: number;
    filesChanged: number;
}

export class GitHubService {
    /**
     * Get Octokit instance for a user
     */
    private async getOctokitForUser(userId: string): Promise<Octokit> {
        const user = await prisma.user.findUnique({
            where: { id: userId },
            select: { githubAccessToken: true },
        });

        if (!user || !user.githubAccessToken) {
            throw new Error('GitHub access token not found. Please re-authenticate.');
        }

        const accessToken = decrypt(user.githubAccessToken);
        return new Octokit({ auth: accessToken });
    }

    /**
     * List user's GitHub repositories
     */
    async getUserRepositories(userId: string) {
        const octokit = await this.getOctokitForUser(userId);

        const { data: repos } = await octokit.repos.listForAuthenticatedUser({
            sort: 'updated',
            per_page: 100,
        });

        return repos.map((repo) => ({
            id: repo.id,
            name: repo.name,
            fullName: repo.full_name,
            description: repo.description,
            private: repo.private,
            url: repo.html_url,
            language: repo.language,
            stars: repo.stargazers_count,
            forks: repo.forks_count,
            updatedAt: repo.updated_at,
        }));
    }

    /**
     * Get repository information
     */
    async getRepositoryInfo(owner: string, repo: string, userId: string) {
        const octokit = await this.getOctokitForUser(userId);

        const { data } = await octokit.repos.get({
            owner,
            repo,
        });

        return {
            id: data.id,
            name: data.name,
            fullName: data.full_name,
            description: data.description,
            private: data.private,
            url: data.html_url,
            language: data.language,
            stars: data.stargazers_count,
            forks: data.forks_count,
            defaultBranch: data.default_branch,
        };
    }

    /**
     * Connect a repository to a project
     */
    async connectRepository(projectId: string, repoFullName: string, userId: string) {
        // Verify user owns the project
        const project = await prisma.project.findFirst({
            where: { id: projectId, userId },
        });

        if (!project) {
            throw new Error('Project not found or access denied');
        }

        // Get repository info
        const [owner, repo] = repoFullName.split('/');
        const repoInfo = await this.getRepositoryInfo(owner, repo, userId);

        // Update project
        await prisma.project.update({
            where: { id: projectId },
            data: {
                githubRepo: repoFullName,
                githubRepoId: repoInfo.id,
                githubInstalled: true,
            },
        });

        return repoInfo;
    }

    /**
     * Disconnect repository from project
     */
    async disconnectRepository(projectId: string, userId: string) {
        const project = await prisma.project.findFirst({
            where: { id: projectId, userId },
        });

        if (!project) {
            throw new Error('Project not found or access denied');
        }

        await prisma.project.update({
            where: { id: projectId },
            data: {
                githubRepo: null,
                githubRepoId: null,
                githubInstalled: false,
                githubWebhookId: null,
                lastGithubSync: null,
            },
        });
    }

    /**
     * Sync commits from GitHub
     */
    async syncCommits(projectId: string, userId: string) {
        const project = await prisma.project.findFirst({
            where: { id: projectId, userId },
        });

        if (!project || !project.githubRepo) {
            throw new Error('Project not found or no repository connected');
        }

        const [owner, repo] = project.githubRepo.split('/');
        const octokit = await this.getOctokitForUser(userId);

        // Get commits since last sync
        const since = project.lastGithubSync || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000); // 30 days ago

        const { data: commits } = await octokit.repos.listCommits({
            owner,
            repo,
            since: since.toISOString(),
            per_page: 100,
        });

        const newCommits: CommitData[] = [];

        for (const commit of commits) {
            // Skip merge commits
            if (commit.commit.message.startsWith('Merge ')) {
                continue;
            }

            // Skip commits with [skip ci] or [no post]
            if (
                commit.commit.message.includes('[skip ci]') ||
                commit.commit.message.includes('[no post]')
            ) {
                continue;
            }

            // Check if commit already exists
            const existing = await prisma.gitHubCommit.findUnique({
                where: { sha: commit.sha },
            });

            if (existing) {
                continue;
            }

            // Get commit details for stats
            const { data: commitDetail } = await octokit.repos.getCommit({
                owner,
                repo,
                ref: commit.sha,
            });

            const commitData: CommitData = {
                sha: commit.sha,
                message: commit.commit.message,
                author: commit.commit.author?.name || 'Unknown',
                authorEmail: commit.commit.author?.email,
                committedAt: new Date(commit.commit.author?.date || Date.now()),
                url: commit.html_url,
                additions: commitDetail.stats?.additions || 0,
                deletions: commitDetail.stats?.deletions || 0,
                filesChanged: commitDetail.files?.length || 0,
            };

            newCommits.push(commitData);

            // Store commit
            await prisma.gitHubCommit.create({
                data: {
                    ...commitData,
                    projectId,
                },
            });
        }

        // Update last sync time
        await prisma.project.update({
            where: { id: projectId },
            data: { lastGithubSync: new Date() },
        });

        return newCommits;
    }

    /**
     * Get commits for a project
     */
    async getCommits(projectId: string, userId: string, limit = 50) {
        const project = await prisma.project.findFirst({
            where: { id: projectId, userId },
        });

        if (!project) {
            throw new Error('Project not found or access denied');
        }

        return await prisma.gitHubCommit.findMany({
            where: { projectId },
            orderBy: { committedAt: 'desc' },
            take: limit,
            include: {
                update: {
                    select: {
                        id: true,
                        content: true,
                    },
                },
            },
        });
    }

    /**
     * Parse conventional commit message
     */
    parseCommitMessage(message: string): {
        type: string;
        scope?: string;
        subject: string;
        breaking: boolean;
    } {
        // Conventional commit format: type(scope): subject
        const conventionalRegex = /^(\w+)(?:\(([^)]+)\))?(!)?:\s*(.+)$/;
        const match = message.match(conventionalRegex);

        if (match) {
            return {
                type: match[1],
                scope: match[2],
                breaking: !!match[3],
                subject: match[4],
            };
        }

        // Fallback: treat entire message as subject
        return {
            type: 'chore',
            subject: message.split('\n')[0],
            breaking: false,
        };
    }

    /**
     * Should skip commit for content generation
     */
    shouldSkipCommit(message: string): boolean {
        const skipPatterns = [
            /^Merge /i,
            /^Update README/i,
            /^Fix typo/i,
            /^docs:/i,
            /^\[skip ci\]/i,
            /^\[no post\]/i,
            /^chore\(deps\):/i,
        ];

        return skipPatterns.some((pattern) => pattern.test(message));
    }

    /**
     * Generate update content from commits
     */
    async generateUpdateFromCommits(commits: CommitData[], projectId: string) {
        if (commits.length === 0) {
            return null;
        }

        // Group commits by type
        const grouped: Record<string, CommitData[]> = {};
        for (const commit of commits) {
            const parsed = this.parseCommitMessage(commit.message);
            if (!grouped[parsed.type]) {
                grouped[parsed.type] = [];
            }
            grouped[parsed.type].push(commit);
        }

        // Generate summary
        let summary = '';
        const totalAdditions = commits.reduce((sum, c) => sum + c.additions, 0);
        const totalDeletions = commits.reduce((sum, c) => sum + c.deletions, 0);

        if (grouped.feat) {
            summary += `Added ${grouped.feat.length} new feature${grouped.feat.length > 1 ? 's' : ''}. `;
        }
        if (grouped.fix) {
            summary += `Fixed ${grouped.fix.length} bug${grouped.fix.length > 1 ? 's' : ''}. `;
        }
        if (grouped.refactor) {
            summary += `Refactored code. `;
        }

        summary += `\n\n${commits.length} commit${commits.length > 1 ? 's' : ''} • +${totalAdditions} -${totalDeletions}`;

        // Create update
        const update = await prisma.update.create({
            data: {
                content: summary,
                type: 'github_commit',
                source: 'github',
                projectId,
                metadata: {
                    commits: commits.map((c) => c.sha),
                    stats: { additions: totalAdditions, deletions: totalDeletions },
                },
            },
        });

        // Link commits to update
        await prisma.gitHubCommit.updateMany({
            where: {
                sha: { in: commits.map((c) => c.sha) },
            },
            data: {
                updateId: update.id,
            },
        });

        return update;
    }

    /**
     * Install webhook for repository
     */
    async installWebhook(projectId: string, userId: string, webhookUrl: string) {
        const project = await prisma.project.findFirst({
            where: { id: projectId, userId },
        });

        if (!project || !project.githubRepo) {
            throw new Error('Project not found or no repository connected');
        }

        const [owner, repo] = project.githubRepo.split('/');
        const octokit = await this.getOctokitForUser(userId);

        // Create webhook
        const { data: webhook } = await octokit.repos.createWebhook({
            owner,
            repo,
            config: {
                url: webhookUrl,
                content_type: 'json',
                secret: process.env.GITHUB_WEBHOOK_SECRET,
            },
            events: ['push', 'release'],
        });

        // Update project
        await prisma.project.update({
            where: { id: projectId },
            data: { githubWebhookId: webhook.id },
        });

        return webhook;
    }

    /**
     * Uninstall webhook
     */
    async uninstallWebhook(projectId: string, userId: string) {
        const project = await prisma.project.findFirst({
            where: { id: projectId, userId },
        });

        if (!project || !project.githubRepo || !project.githubWebhookId) {
            throw new Error('Project not found or no webhook installed');
        }

        const [owner, repo] = project.githubRepo.split('/');
        const octokit = await this.getOctokitForUser(userId);

        await octokit.repos.deleteWebhook({
            owner,
            repo,
            hook_id: project.githubWebhookId,
        });

        await prisma.project.update({
            where: { id: projectId },
            data: { githubWebhookId: null },
        });
    }
}

export const githubService = new GitHubService();
