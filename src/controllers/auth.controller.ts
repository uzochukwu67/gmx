import { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import config from '../config';

export class AuthController {
    // Get current authenticated user
    async getCurrentUser(req: Request, res: Response) {
        try {
            // User is already attached by requireAuth middleware
            res.json({ user: req.user });
        } catch (error) {
            console.error('Error getting current user:', error);
            res.status(500).json({ error: 'Failed to get user' });
        }
    }

    // Handle GitHub OAuth callback
    async githubCallback(req: Request, res: Response) {
        try {
            // User is authenticated via Passport
            const user = req.user;

            if (!user) {
                return res.redirect(`${config.frontendUrl}/login?error=auth_failed`);
            }

            // Generate JWT token
            const token = jwt.sign(
                { userId: (user as any).id },
                config.jwt.secret,
                { expiresIn: config.jwt.expiresIn } as jwt.SignOptions
            );

            // Set HTTP-only cookie
            res.cookie('token', token, {
                httpOnly: true,
                secure: config.nodeEnv === 'production',
                sameSite: 'lax',
                maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
            });

            // Redirect to frontend dashboard
            res.redirect(`${config.frontendUrl}/dashboard`);
        } catch (error) {
            console.error('GitHub callback error:', error);
            res.redirect(`${config.frontendUrl}/login?error=server_error`);
        }
    }

    // Logout user
    async logout(_req: Request, res: Response) {
        try {
            // Clear the auth cookie
            res.clearCookie('token');
            res.json({ message: 'Logged out successfully' });
        } catch (error) {
            console.error('Logout error:', error);
            res.status(500).json({ error: 'Failed to logout' });
        }
    }
}

export const authController = new AuthController();
