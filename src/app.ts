import express, { Request, Response, NextFunction } from 'express';
import dotenv from 'dotenv';
import cors from 'cors';

// Import database and models
import { sequelize } from './models';
import { User, Project, Task } from './models';

// Import routes
import authRoutes from './routes/authRoutes';
import userRoutes from './routes/userRoutes';
import projectRoutes from './routes/projectRoutes';
import taskRoutes from './routes/taskRoutes';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// =====================
// Middleware
// =====================

// Fix CORS: allow both localhost and 127.0.0.1
app.use(cors({
  origin: ['http://localhost:3000', 'http://127.0.0.1:3000'], 
  credentials: true,  // Allow cookies or authorization headers
}));

app.use(express.json());

// =====================
// Connect to DB
// =====================

const connectDB = async () => {
  try {
    await sequelize.authenticate();
    console.log('✅ Database connected successfully.');

    // Use alter: false to avoid ALTER warnings
    await sequelize.sync({ alter: false });
    console.log('✅ Database models synchronized.');

    // Create default admin if none exists
    const adminUser = await User.findOne({ where: { role: 'Admin' } });
    if (!adminUser) {
      await User.create({
        username: 'admin',
        email: 'admin@example.com',
        password: 'adminpassword', // Change in production!
        role: 'Admin',
      });
      console.log('✅ Default Admin user created (username: admin, password: adminpassword)');
    }

  } catch (error: any) {
    console.error('❌ Unable to connect to the database:', error);
    process.exit(1);
  }
};

connectDB();

// =====================
// Routes
// =====================

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/tasks', taskRoutes);

// Root route
app.get('/', (req: Request, res: Response) => {
  res.send('Project Management Backend API is running!');
});

// Error handling
app.use((err: Error, req: Request, res: Response, next: NextFunction) => {
  console.error(err.stack);
  res.status(500).json({ message: 'Something went wrong!', error: err.message });
});

// =====================
// Start server
// =====================
app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
});
