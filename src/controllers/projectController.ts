import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/authMiddleware';
import Project from '../models/project';
import User from '../models/user';
import Task from '../models/task'; // For task counts

// @desc    Get all projects (Admin: all, PM: only their projects, Employee: projects they have tasks in)
// @route   GET /api/projects
// @access  Private (Admin, Project Manager, Employee)
const getProjects = async (req: AuthenticatedRequest, res: Response) => {
  try {
    let whereClause: any = {};
    let includeClause: any[] = [
      {
        model: User,
        as: 'projectManager',
        attributes: ['id', 'username', 'email'],
      },
    ];

    if (req.user?.role === 'Project Manager') {
      whereClause.projectManagerId = req.user.id;
    } else if (req.user?.role === 'Employee') {
      const tasksForEmployee = await Task.findAll({
        where: { assignedToId: req.user.id },
        attributes: ['projectId'],
        group: ['projectId'],
      });
      const projectIds = tasksForEmployee.map(task => task.projectId);
      if (projectIds.length > 0) {
        whereClause.id = projectIds;
      } else {
        return res.json([]);
      }
    }

    const projects = await Project.findAll({
      where: whereClause,
      include: includeClause,
      order: [['name', 'ASC']], // fixed: use 'name' instead of 'username'
    });

    res.json(projects);
  } catch (error: any) {
    console.error('Error in getProjects:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};


// @desc    Get single project by ID
// @route   GET /api/projects/:id
const getProjectById = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const project = await Project.findByPk(req.params.id, {
      include: [
        {
          model: User,
          as: 'projectManager',
          attributes: ['id', 'username', 'email'],
        },
        {
          model: Task,
          as: 'tasks',
        },
      ],
    });

    if (!project) return res.status(404).json({ message: 'Project not found' });

    if (req.user?.role === 'Admin') {
      // Admin has full access
    } else if (req.user?.role === 'Project Manager') {
      if (project.projectManagerId !== req.user.id) {
        return res.status(403).json({ message: 'Not authorized to access this project' });
      }
    } else if (req.user?.role === 'Employee') {
      const hasTaskInProject = await Task.count({
        where: {
          projectId: project.id,
          assignedToId: req.user.id,
        },
      });
      if (hasTaskInProject === 0) {
        return res.status(403).json({ message: 'Not authorized to access this project (no assigned tasks).' });
      }
    }

    res.json(project);
  } catch (error: any) {
    console.error('Error in getProjectById:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};


// @desc    Create a new project
// @route   POST /api/projects
// @access  Private (Admin, Project Manager)
const createProject = async (req: AuthenticatedRequest, res: Response) => {
  const { name, description, status, projectManagerId } = req.body;

  try {
    if (!name) {
      return res.status(400).json({ message: 'Project username is required.' });
    }

    let actualProjectManagerId = projectManagerId;

    if (req.user?.role === 'Project Manager') {
      actualProjectManagerId = req.user.id;
    } else if (req.user?.role === 'Admin') {
      if (!actualProjectManagerId) {
        return res.status(400).json({ message: 'Project manager ID is required for Admin to create a project.' });
      }
      const manager = await User.findByPk(actualProjectManagerId);
      if (!manager || (manager.role !== 'Admin' && manager.role !== 'Project Manager')) {
        return res.status(400).json({ message: 'Invalid project manager ID provided. User must be an Admin or Project Manager.' });
      }
    } else {
      return res.status(403).json({ message: 'Not authorized to create projects' });
    }

    const project = await Project.create({
      name,
      description,
      status: status || 'Planning',
      projectManagerId: actualProjectManagerId,
    });

    res.status(201).json(project);
  } catch (error: any) {
    console.error(error);
    if (error.name === 'SequelizeUniqueConstraintError') {
      return res.status(400).json({ message: 'Project with this username already exists.' });
    }
    if (error.name === 'SequelizeValidationError') {
      return res.status(400).json({ message: error.errors.map((e: any) => e.message).join(', ') });
    }
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// @desc    Update a project
// @route   PUT /api/projects/:id
// @access  Private (Admin, Project Manager)
const updateProject = async (req: AuthenticatedRequest, res: Response) => {
  const { name, description, status, projectManagerId } = req.body;
  const projectId = req.params.id;

  try {
    const project = await Project.findByPk(projectId);

    if (!project) return res.status(404).json({ message: 'Project not found' });

    if (req.user?.role === 'Project Manager' && project.projectManagerId !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized to update this project' });
    }

    if (name) project.setDataValue('name', name); // safer TS fix
    if (description !== undefined) project.setDataValue('description', description);
    if (status) project.setDataValue('status', status);

    if (req.user?.role === 'Admin' && projectManagerId) {
      const manager = await User.findByPk(projectManagerId);
      if (!manager || (manager.role !== 'Admin' && manager.role !== 'Project Manager')) {
        return res.status(400).json({ message: 'Invalid project manager ID provided. User must be an Admin or Project Manager.' });
      }
      project.projectManagerId = projectManagerId;
    } else if (req.user?.role === 'Project Manager' && projectManagerId && projectManagerId !== req.user.id) {
      return res.status(403).json({ message: 'Project Managers cannot reassign projects to other managers' });
    }

    const updatedProject = await project.save();
    res.json(updatedProject);
  } catch (error: any) {
    console.error(error);
    if (error.name === 'SequelizeUniqueConstraintError') {
      return res.status(400).json({ message: 'Project with this username already exists.' });
    }
    if (error.name === 'SequelizeValidationError') {
      return res.status(400).json({ message: error.errors.map((e: any) => e.message).join(', ') });
    }
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// @desc    Delete a project
// @route   DELETE /api/projects/:id
// @access  Private (Admin, Project Manager)
const deleteProject = async (req: AuthenticatedRequest, res: Response) => {
  const projectId = req.params.id;

  try {
    const project = await Project.findByPk(projectId);

    if (!project) return res.status(404).json({ message: 'Project not found' });

    if (req.user?.role === 'Project Manager' && project.projectManagerId !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized to delete this project' });
    }

    await project.destroy();
    res.json({ message: 'Project removed successfully.' });
  } catch (error: any) {
    console.error(error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

export {
  getProjects,
  getProjectById,
  createProject,
  updateProject,
  deleteProject,
};
