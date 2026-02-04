import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { PrismaClient } from '@prisma/client';
import config from '../config';

const prisma = new PrismaClient();

interface JWTPayload {
    userId: string;
}

/**
 * Middleware to require authentication
 * Returns 401 if user is not authenticated
 */
export const requireAuth = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        // Get token from cookie or Authorization header
        const token = req.cookies?.token || req.headers.authorization?.replace('Bearer ', '');

        if (!token) {
            return res.status(401).json({ error: 'Authentication required' });
        }

        // Verify JWT
        const decoded = jwt.verify(token, config.jwt.secret) as JWTPayload;

        // Get user from database
        const user = await prisma.user.findUnique({
            where: { id: decoded.userId },
            select: {
                id: true,
                email: true,
                name: true,
                avatarUrl: true,
                githubId: true,
                githubUsername: true,
                createdAt: true,
                updatedAt: true,
            },
        });

        if (!user) {
            return res.status(401).json({ error: 'User not found' });
        }

        // Attach user to request
        req.user = user as any;
        next();
    } catch (error) {
        if (error instanceof jwt.JsonWebTokenError) {
            return res.status(401).json({ error: 'Invalid token' });
        }
        if (error instanceof jwt.TokenExpiredError) {
            return res.status(401).json({ error: 'Token expired' });
        }
        console.error('Auth middleware error:', error);
        return res.status(500).json({ error: 'Authentication failed' });
    }
};

/**
 * Optional authentication middleware
 * Attaches user if authenticated, but doesn't fail if not
 */
export const optionalAuth = async (
    req: Request,
    _res: Response,
    next: NextFunction
) => {
    try {
        const token = req.cookies?.token || req.headers.authorization?.replace('Bearer ', '');

        if (!token) {
            return next();
        }

        const decoded = jwt.verify(token, config.jwt.secret) as JWTPayload;
        const user = await prisma.user.findUnique({
            where: { id: decoded.userId },
            select: {
                id: true,
                email: true,
                name: true,
                avatarUrl: true,
                githubId: true,
                githubUsername: true,
                createdAt: true,
                updatedAt: true,
            },
        });

        if (user) {
            req.user = user as any;
        }

        next();
    } catch (error) {
        // Silently fail for optional auth
        next();
    }
};
