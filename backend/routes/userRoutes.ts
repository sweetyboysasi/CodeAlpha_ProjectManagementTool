import { Router } from 'express';
import { changePassword, listUsers, updateProfile } from '../controllers/userController';
import { requireAuth } from '../middleware/auth';

const router = Router();

router.use(requireAuth);
router.get('/', listUsers);
router.patch('/profile', updateProfile);
router.patch('/password', changePassword);

export default router;
