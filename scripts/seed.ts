import sequelize from '../src/config/database';
import User from '../src/models/user';
import Project from '../src/models/project';
import Task from '../src/models/task';

async function seed() {
  try {
    // Connect and sync database
    await sequelize.sync({ force: true }); // WARNING: drops all tables
    console.log('Database synced.');

    // Create Users
    const users = await Promise.all([
      User.create({ username: 'admin', email: 'admin@example.com', password: 'admin123', role: 'Admin' }),
      User.create({ username: 'pm1', email: 'pm1@example.com', password: 'pm123', role: 'Project Manager' }),
      User.create({ username: 'employee1', email: 'employee1@example.com', password: 'emp123', role: 'Employee' }),
      User.create({ username: 'employee2', email: 'employee2@example.com', password: 'emp123', role: 'Employee' }),
    ]);
    console.log('Users created.');

    // Create Projects
    const projects = await Promise.all([
      Project.create({ name: 'Project Alpha', description: 'First project', status: 'Planning', projectManagerId: users[1].id }),
      Project.create({ name: 'Project Beta', description: 'Second project', status: 'Active', projectManagerId: users[1].id }),
    ]);
    console.log('Projects created.');

    // Create Tasks
    const tasks = await Promise.all([
      Task.create({ title: 'Design Database', description: 'Create ER diagram', status: 'To Do', priority: 'High', projectId: projects[0].id, assignedToId: users[2].id }),
      Task.create({ title: 'Setup Backend', description: 'Initialize Node.js project', status: 'In Progress', priority: 'Medium', projectId: projects[0].id, assignedToId: users[3].id }),
      Task.create({ title: 'Frontend Layout', description: 'Design UI with Tailwind', status: 'To Do', priority: 'Medium', projectId: projects[1].id, assignedToId: users[2].id }),
      Task.create({ title: 'Deploy App', description: 'Deploy to server', status: 'Done', priority: 'Low', projectId: projects[1].id }),
    ]);
    console.log('Tasks created.');

    console.log('Seeding completed!');
    process.exit(0);
  } catch (err) {
    console.error('Seeding failed:', err);
    process.exit(1);
  }
}

seed();
