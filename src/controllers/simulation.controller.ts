import { Request, Response } from 'express';
import { blockchainSensor } from '../services/sensors/blockchain.sensor';
import { githubSensor } from '../services/sensors/github.sensor';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export class SimulationController {
    /**
     * Trigger a mock blockchain event for a project
     */
    async triggerBlockchainEvent(req: Request, res: Response) {
        const { projectId } = req.body;

        try {
            await blockchainSensor.monitorProject(projectId);
            res.json({ message: 'Blockchain event simulation triggered' });
        } catch (error: any) {
            res.status(500).json({ error: error.message });
        }
    }

    /**
     * Trigger a mock GitHub PR merge
     */
    async triggerGithubPR(req: Request, res: Response) {
        const { projectId } = req.body;

        try {
            const project = await prisma.project.findUnique({
                where: { id: projectId }
            }) as any;

            if (!project || !project.githubRepo) {
                return res.status(400).json({ error: 'Project has no GitHub repo connected' });
            }

            const mockPayload = {
                action: 'closed',
                pull_request: {
                    merged: true,
                    number: Math.floor(Math.random() * 1000),
                    title: 'Integrate Agentic Loop foundation',
                    body: 'This PR adds the Redis workers and Reasoning service for the autonomous agent.',
                    html_url: `https://github.com/${project.githubRepo}/pull/42`,
                    user: { login: 'dev-builder' },
                    base: { ref: 'main' },
                    head: { ref: 'feat/agentic-3' },
                    merged_at: new Date().toISOString()
                },
                repository: {
                    id: project.githubRepoId || 123456, // Fallback for demo
                    full_name: project.githubRepo
                }
            };

            await githubSensor.handleWebhook('pull_request', mockPayload);
            res.json({ message: 'GitHub PR simulation triggered' });
        } catch (error: any) {
            res.status(500).json({ error: error.message });
        }
    }
}

export const simulationController = new SimulationController();
