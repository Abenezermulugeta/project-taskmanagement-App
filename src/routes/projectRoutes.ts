import { Router } from 'express';
import { getProjects, getProjectById, createProject, updateProject, deleteProject } from '../controllers/projectController';
import { protect } from '../middleware/authMiddleware';
import { authorize } from '../middleware/authorizeMiddleware';

const router = Router();

router.route('/')
  .get(protect, authorize(['Admin', 'Project Manager', 'Employee']), getProjects)
  .post(protect, authorize(['Admin', 'Project Manager']), createProject);

router.route('/:id')
  .get(protect, authorize(['Admin', 'Project Manager', 'Employee']), getProjectById) // Employee can view if allowed by PM
  .put(protect, authorize(['Admin', 'Project Manager']), updateProject)
  .delete(protect, authorize(['Admin', 'Project Manager']), deleteProject);

export default router;