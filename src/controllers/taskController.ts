import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/authMiddleware';
import Task from '../models/task';
import Project from '../models/project';
import User from '../models/user';
import { Op } from 'sequelize';

// Helper function to check if a project belongs to a PM or if user is Admin
async function isAuthorizedToManageProject(userId: number, userRole: string, projectId: number): Promise<boolean> {
  if (userRole === 'Admin') {
    return true;
  }
  if (userRole === 'Project Manager') {
    const project = await Project.findByPk(projectId);
    return project?.projectManagerId === userId;
  }
  return false;
}

// @desc    Get all tasks (Admin: all, PM: their projects, Employee: assigned to them)
// @route   GET /api/tasks
// @route   GET /api/projects/:projectId/tasks (optional project filter)
// @access  Private (Admin, Project Manager, Employee)
const getTasks = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user;
    if (!user) return res.status(401).json({ message: 'User not authenticated' });

    const { projectId } = req.query;
    let whereClause: any = {};

    // Parse projectId safely
    const parsedProjectId = projectId ? Number(projectId) : undefined;
if (projectId && (parsedProjectId === undefined || isNaN(parsedProjectId))) {
  return res.status(400).json({ message: 'Invalid projectId' });
}


    if (user.role === 'Admin') {
      if (parsedProjectId) whereClause.projectId = parsedProjectId;
    } else if (user.role === 'Project Manager') {
      const managedProjects = await Project.findAll({
        where: { projectManagerId: user.id },
        attributes: ['id'],
      });
      const managedProjectIds = managedProjects.map(p => p.id);

      if (managedProjectIds.length === 0) return res.json([]);
      if (parsedProjectId) {
        if (!managedProjectIds.includes(parsedProjectId)) {
          return res.status(403).json({ message: 'Not authorized to view tasks for this project' });
        }
        whereClause.projectId = parsedProjectId;
      } else {
        whereClause.projectId = { [Op.in]: managedProjectIds };
      }
    } else if (user.role === 'Employee') {
      whereClause.assignedToId = user.id;
      if (parsedProjectId) whereClause.projectId = parsedProjectId;
    } else {
      return res.status(403).json({ message: 'Not authorized to view tasks' });
    }

    const tasks = await Task.findAll({
      where: whereClause,
      include: [
        {
          model: Project,
          as: 'project', // must match Task.belongsTo(Project, { as: 'project' })
          attributes: ['id', 'name', 'projectManagerId'],
          required: false, // prevent crash if project is deleted
        },
        {
          model: User,
          as: 'assignedTo', // must match Task.belongsTo(User, { as: 'assignedTo' })
          attributes: ['id', 'username', 'email'],
          required: false, // prevent crash if user is deleted
        },
      ],
      order: [['dueDate', 'ASC']],
    });

    res.json(tasks);
  } catch (error: any) {
    console.error('Error in getTasks:', error);
    res.status(500).json({ message: 'Server error', error: error.message || String(error) });
  }
};

const getTaskById = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const task = await Task.findByPk(req.params.id, {
      include: [
        {
          model: Project,
          as: 'project',
          attributes: ['id', 'name', 'projectManagerId'],
          required: false,
        },
        {
          model: User,
          as: 'assignedTo',
          attributes: ['id', 'username', 'email'],
          required: false,
        },
      ],
    });

    if (!task) return res.status(404).json({ message: 'Task not found' });

    const user = req.user!;
    if (user.role === 'Admin') {
      // full access
    } else if (user.role === 'Project Manager') {
      if (!task.project || task.project.projectManagerId !== user.id) {
        return res.status(403).json({ message: 'Not authorized to view this task' });
      }
    } else if (user.role === 'Employee') {
      if (task.assignedToId !== user.id) {
        return res.status(403).json({ message: 'Not authorized to view this task' });
      }
    } else {
      return res.status(403).json({ message: 'Not authorized to view tasks' });
    }

    res.json(task);
  } catch (error: any) {
    console.error('Error in getTaskById:', error);
    res.status(500).json({ message: 'Server error', error: error.message || String(error) });
  }
};

const createTask = async (req: AuthenticatedRequest, res: Response) => {
  const { title, description, status, priority, dueDate, projectId, assignedToId } = req.body;

  try {
    // Authorization check for projectId
    if (!(await isAuthorizedToManageProject(req.user!.id, req.user!.role, projectId))) {
      return res.status(403).json({ message: 'Not authorized to create tasks for this project' });
    }

    // If assignedToId is provided, ensure the assigned user exists and is not an Admin
    if (assignedToId) {
      const assignee = await User.findByPk(assignedToId);
      if (!assignee) {
        return res.status(400).json({ message: 'Assigned user not found' });
      }
      // Optional: Prevent assigning tasks to Admins if that's a business rule
      // if (assignee.role === 'Admin') {
      //   return res.status(400).json({ message: 'Cannot assign tasks to Admin users' });
      // }
    }

    const task = await Task.create({
      title,
      description,
      status,
      priority,
      dueDate,
      projectId,
      assignedToId,
    });

    res.status(201).json(task);
  } catch (error: any) {
    console.error(error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// @desc    Update a task
// @route   PUT /api/tasks/:id
// @access  Private (Admin, Project Manager, Employee - if assigned)
const updateTask = async (req: AuthenticatedRequest, res: Response) => {
  const taskId = req.params.id;
  const { title, description, status, priority, dueDate, projectId, assignedToId } = req.body;

  try {
    const task = await Task.findByPk(taskId, {
      include: [{ model: Project, as: 'project', attributes: ['projectManagerId'] }],
    });

    if (!task) {
      return res.status(404).json({ message: 'Task not found' });
    }

    // Authorization
    if (req.user?.role === 'Admin') {
      // Admin has full access
    } else if (req.user?.role === 'Project Manager') {
      if (task.project?.projectManagerId !== req.user.id) {
        return res.status(403).json({ message: 'Not authorized to update this task' });
      }
    } else if (req.user?.role === 'Employee') {
      // Employees can only update tasks assigned to them and only certain fields (e.g., status)
      if (task.assignedToId !== req.user.id) {
        return res.status(403).json({ message: 'Not authorized to update this task' });
      }
      // Restrict fields for employees
      const allowedEmployeeUpdates = ['status', 'description']; // Define what an employee can change
      const updatesAttempted = Object.keys(req.body);
      const unauthorizedUpdates = updatesAttempted.filter(field => !allowedEmployeeUpdates.includes(field));
      if (unauthorizedUpdates.length > 0) {
        return res.status(403).json({ message: `Employees can only update: ${allowedEmployeeUpdates.join(', ')}` });
      }

    } else {
        return res.status(403).json({ message: 'Not authorized to update tasks' });
    }


    // Only Admin/PM can change projectId or assignedToId
    if (req.user?.role !== 'Employee') {
        if (projectId && !(await isAuthorizedToManageProject(req.user!.id, req.user!.role, projectId))) {
            return res.status(403).json({ message: 'Not authorized to move task to this project' });
        }
        if (assignedToId) {
            const assignee = await User.findByPk(assignedToId);
            if (!assignee) {
                return res.status(400).json({ message: 'Assigned user not found' });
            }
        }
        task.projectId = projectId || task.projectId;
        task.assignedToId = assignedToId === null ? null : (assignedToId || task.assignedToId); // Allow unassigning
    }

    task.title = title || task.title;
    task.description = description || task.description;
    task.status = status || task.status;
    task.priority = priority || task.priority;
    task.dueDate = dueDate || task.dueDate;


    const updatedTask = await task.save();
    res.json(updatedTask);
  } catch (error: any) {
    console.error(error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// @desc    Delete a task
// @route   DELETE /api/tasks/:id
// @access  Private (Admin, Project Manager)
const deleteTask = async (req: AuthenticatedRequest, res: Response) => {
  const taskId = req.params.id;

  try {
    const task = await Task.findByPk(taskId, {
      include: [{ model: Project, as: 'project', attributes: ['projectManagerId'] }],
    });

    if (!task) {
      return res.status(404).json({ message: 'Task not found' });
    }

    // Authorization
    if (req.user?.role === 'Admin') {
      // Admin has full access
    } else if (req.user?.role === 'Project Manager') {
      if (task.project?.projectManagerId !== req.user.id) {
        return res.status(403).json({ message: 'Not authorized to delete this task' });
      }
    } else {
      return res.status(403).json({ message: 'Not authorized to delete tasks' });
    }

    await task.destroy();
    res.json({ message: 'Task removed' });
  } catch (error: any) {
    console.error(error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

export {
  getTasks,
  getTaskById,
  createTask,
  updateTask,
  deleteTask,
};