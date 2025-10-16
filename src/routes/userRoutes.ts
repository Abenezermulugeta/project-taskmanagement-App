import { Router } from 'express';
import { getUsers, getUserById, createUser, updateUser, deleteUser } from '../controllers/userController';
import { protect } from '../middleware/authMiddleware';
import { authorize } from '../middleware/authorizeMiddleware';

const router = Router();

// All user management routes require 'Admin' role
router.route('/')
  .get(protect, authorize(['Admin', 'Employee']), getUsers)
  .post(protect, authorize(['Admin']), createUser); // Admin can create users with specific roles

router.route('/:id')
  .get(protect, authorize(['Admin']), getUserById)
  .put(protect, authorize(['Admin','Employee']), updateUser)
  .delete(protect, authorize(['Admin']), deleteUser);

export default router;