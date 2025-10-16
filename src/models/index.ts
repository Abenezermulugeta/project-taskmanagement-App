import sequelize from '../config/database';
import User from './user';
import Project from './project'; // CORRECTED: Import Project from './project'
import Task from './task';

// --- Define Associations ---

// User has many Projects (User is the Project Manager)
User.hasMany(Project, {
  foreignKey: 'projectManagerId',
  as: 'managedProjects', // Alias for the association
  onDelete: 'SET NULL', // What happens if a User (manager) is deleted
});
Project.belongsTo(User, {
  foreignKey: 'projectManagerId',
  as: 'projectManager',
});

// Project has many Tasks
Project.hasMany(Task, {
  foreignKey: 'projectId',
  as: 'tasks',
  onDelete: 'CASCADE', // If a project is deleted, its tasks are also deleted
});
Task.belongsTo(Project, {
  foreignKey: 'projectId',
  as: 'project',
});

// Task belongs to a User (assigned to)
User.hasMany(Task, {
  foreignKey: 'assignedToId',
  as: 'assignedTasks',
  onDelete: 'SET NULL', // If a User (assignee) is deleted, their tasks are unassigned
});
Task.belongsTo(User, {
  foreignKey: 'assignedToId',
  as: 'assignedTo',
});

// --- Export Models ---
export {
  sequelize,
  User,
  Project,
  Task,
};