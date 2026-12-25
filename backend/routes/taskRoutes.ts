import { Router } from 'express';
import {
  createComment,
  deleteComment,
  listTaskComments,
} from '../controllers/commentController';
import {
  createTask,
  deleteTask,
  getTask,
  listTasks,
  updateTask,
} from '../controllers/taskController';
import { requireAuth } from '../middleware/auth';

const router = Router();

router.use(requireAuth);
router.get('/', listTasks);
router.post('/', createTask);
router.get('/:id', getTask);
router.patch('/:id', updateTask);
router.delete('/:id', deleteTask);
router.get('/:taskId/comments', listTaskComments);
router.post('/:taskId/comments', createComment);
router.delete('/comments/:commentId', deleteComment);

export default router;
