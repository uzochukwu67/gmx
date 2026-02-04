import { User } from '@prisma/client';

declare global {
    namespace Express {
        interface User {
            id: string;
            email: string;
            name?: string | null;
            avatarUrl?: string | null;
            githubId?: string | null;
            githubUsername?: string | null;
            createdAt: Date;
            updatedAt: Date;
        }

        interface Request {
            user?: User;
        }
    }
}

export { };
