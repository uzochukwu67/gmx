import { Router } from 'express';
import passport from '../auth/passport';
import { authController } from '../controllers/auth.controller';
import { requireAuth } from '../middleware/auth.middleware';

const router = Router();

// GitHub OAuth routes
router.get('/github', passport.authenticate('github', { scope: ['user:email', 'read:user'] }));

router.get(
    '/github/callback',
    passport.authenticate('github', {
        session: false,
        failureRedirect: '/login?error=auth_failed'
    }),
    authController.githubCallback
);

// Get current user
router.get('/me', requireAuth, authController.getCurrentUser);

// Logout
router.post('/logout', authController.logout);

export default router;
