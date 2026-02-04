import { addObservation } from '../agent/queue.service';
import { PrismaClient } from '@prisma/client';
// Note: In a real app we'd use ethers or viem here. 
// For this hackathon demo, we'll create a simulated sensor that identifies key events.

const prisma = new PrismaClient();

export class BlockchainSensor {
    /**
     * Start monitoring a project's contract
     */
    async monitorProject(projectId: string) {
        const project = await prisma.project.findUnique({
            where: { id: projectId }
        });

        if (!project || !project.contractAddress) {
            console.log(`[BlockchainSensor] No contract found for project ${projectId}`);
            return;
        }

        console.log(`[BlockchainSensor] Starting observation of ${project.contractAddress} on ${project.blockchain}`);

        // Simulation of event detection
        // In reality, this would be a WebSocket listener or polling job
        this.simulateEventDetection(project);
    }

    private simulateEventDetection(project: any) {
        // Randomly simulate an event for the demo/reasoning test
        const events = [
            { type: 'contract_deployment', data: { tx: '0xabc...', gas: 2000000 } },
            { type: 'governance_proposal', data: { title: 'Add rewards for LP', id: 42 } },
            { type: 'milestone_volume', data: { volume: '$1,000,000', period: '24h' } }
        ];

        const randomEvent = events[Math.floor(Math.random() * events.length)];

        // Add to observation queue
        addObservation('blockchain_event', {
            address: project.contractAddress,
            network: project.blockchain,
            event: randomEvent.type,
            details: randomEvent.data
        }, project.id);
    }
}

export const blockchainSensor = new BlockchainSensor();
