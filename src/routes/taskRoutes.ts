import { Router } from 'express';
import { getTasks, getTaskById, createTask, updateTask, deleteTask } from '../controllers/taskController';
import { protect } from '../middleware/authMiddleware';
import { authorize } from '../middleware/authorizeMiddleware';

const router = Router();

// Routes for all tasks
router.route('/')
  .get(protect, authorize(['Admin', 'Project Manager', 'Employee']), getTasks)
  .post(protect, authorize(['Admin', 'Project Manager']), createTask);

// Routes for a specific task by ID
router.route('/:id')
  .get(protect, authorize(['Admin', 'Project Manager', 'Employee']), getTaskById)
  .put(protect, authorize(['Admin', 'Project Manager', 'Employee']), updateTask) // Employee can update own task status
  .delete(protect, authorize(['Admin', 'Project Manager']), deleteTask);

// Alternative route for tasks within a specific project (optional, can be handled by query param)
// router.route('/project/:projectId')
//   .get(protect, authorize(['Admin', 'Project Manager', 'Employee']), getTasks); // Handled by query in getTasks

export default router;