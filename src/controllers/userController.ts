import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/authMiddleware';
import User from '../models/user';
import Project from '../models/project'; // Import Project for PM assignment check
import { Op } from 'sequelize';

// @desc    Get all users
// @route   GET /api/users
// @access  Private/Admin
const getUsers = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const users = await User.findAll({
      attributes: ['id', 'username', 'email', 'role', 'createdAt'],
      order: [['username', 'ASC']],
    });
    res.json(users);
  } catch (error: any) {
    console.error(error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// @desc    Get user by ID
// @route   GET /api/users/:id
// @access  Private/Admin
const getUserById = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = await User.findByPk(req.params.id, {
      attributes: ['id', 'username', 'email', 'role', 'createdAt'],
    });

    if (user) {
      res.json(user);
    } else {
      res.status(404).json({ message: 'User not found' });
    }
  } catch (error: any) {
    console.error(error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};


// @desc    Create a user (Admin can create with specific role)
// @route   POST /api/users
// @access  Private/Admin
const createUser = async (req: AuthenticatedRequest, res: Response) => {
  const { username, email, password, role } = req.body;

  try {
    const userExists = await User.findOne({ where: { email } });
    if (userExists) {
      return res.status(400).json({ message: 'User with this email already exists' });
    }

    if (!username || !email || !password || !role) {
      return res.status(400).json({ message: 'Please provide username, email, password, and role.' });
    }
    
    // Ensure the role provided is valid
    const validRoles: User['role'][] = ['Admin', 'Project Manager', 'Employee'];
    if (!validRoles.includes(role)) {
        return res.status(400).json({ message: `Invalid role: ${role}. Must be one of ${validRoles.join(', ')}` });
    }

    const user = await User.create({
      username,
      email,
      password,
      role,
    });

    // Exclude password from the response
    const { password: _, ...userWithoutPassword } = user.toJSON();

    res.status(201).json(userWithoutPassword);

  } catch (error: any) {
    console.error(error);
    // Handle validation errors from Sequelize
    if (error.name === 'SequelizeUniqueConstraintError') {
      return res.status(400).json({ message: 'Username or email already in use.' });
    }
    if (error.name === 'SequelizeValidationError') {
      return res.status(400).json({ message: error.errors.map((e: any) => e.message).join(', ') });
    }
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};


// @desc    Update a user
// @route   PUT /api/users/:id
// @access  Private/Admin
const updateUser = async (req: AuthenticatedRequest, res: Response) => {
  const { username, email, role, password } = req.body;
  const userId = req.params.id;

  try {
    const user = await User.findByPk(userId, { paranoid: false }); // Include soft-deleted users if applicable (not configured yet)

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Prevent Admin from downgrading their own role (optional, but good practice)
    if (req.user?.id === user.id && role && role !== user.role && user.role === 'Admin') {
      return res.status(403).json({ message: 'Admin cannot downgrade their own role.' });
    }

    // Prevent changing role of an existing PM if they manage active projects
    if (user.role === 'Project Manager' && role && role !== 'Project Manager') {
        const activeProjects = await Project.count({
            where: {
                projectManagerId: user.id,
                status: { [Op.ne]: 'Archived' } // Not archived
            }
        });
        if (activeProjects > 0) {
            return res.status(400).json({ message: `Cannot change role of Project Manager with ${activeProjects} active projects.` });
        }
    }

    // Update fields
    if (username) user.username = username;
    if (email) user.email = email;
    if (role) {
        const validRoles: User['role'][] = ['Admin', 'Project Manager', 'Employee'];
        if (!validRoles.includes(role)) {
            return res.status(400).json({ message: `Invalid role: ${role}. Must be one of ${validRoles.join(', ')}` });
        }
        user.role = role;
    }
    if (password) {
      user.password = password; // Hashing happens in model hook
    }

    const updatedUser = await user.save();

    // Exclude password from the response
    const { password: _, ...userWithoutPassword } = updatedUser.toJSON();

    res.json(userWithoutPassword);
  } catch (error: any) {
    console.error(error);
    if (error.name === 'SequelizeUniqueConstraintError') {
      return res.status(400).json({ message: 'Username or email already in use.' });
    }
    if (error.name === 'SequelizeValidationError') {
      return res.status(400).json({ message: error.errors.map((e: any) => e.message).join(', ') });
    }
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// @desc    Delete a user
// @route   DELETE /api/users/:id
// @access  Private/Admin
const deleteUser = async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.params.id;

  try {
    const user = await User.findByPk(userId);

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Prevent Admin from deleting themselves
    if (req.user?.id === user.id) {
        return res.status(403).json({ message: 'Admin cannot delete their own account.' });
    }

    // Prevent deleting a Project Manager with active projects
    if (user.role === 'Project Manager') {
        const activeProjects = await Project.count({
            where: {
                projectManagerId: user.id,
                status: { [Op.ne]: 'Archived' }
            }
        });
        if (activeProjects > 0) {
            return res.status(400).json({ message: `Cannot delete Project Manager with ${activeProjects} active projects.` });
        }
    }

    await user.destroy(); // Sequelize automatically handles CASCADE/SET NULL based on model associations
    res.json({ message: 'User removed successfully.' });
  } catch (error: any) {
    console.error(error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

export {
  getUsers,
  getUserById,
  createUser,
  updateUser,
  deleteUser,
};