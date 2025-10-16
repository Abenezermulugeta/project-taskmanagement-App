import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';
import User from './user';

interface ProjectAttributes {
  id: number;
  name: string;
  description?: string;
  status: 'Planning' | 'Active' | 'Completed' | 'Archived';
  projectManagerId?: number;
  createdAt?: Date;
  updatedAt?: Date;
}

interface ProjectCreationAttributes extends Optional<ProjectAttributes, 'id'> {}

class Project extends Model<ProjectAttributes, ProjectCreationAttributes> implements ProjectAttributes {
  public id!: number;
  public name!: string;
  public description?: string;
  public status!: 'Planning' | 'Active' | 'Completed' | 'Archived';
  public projectManagerId?: number;

  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;

  public readonly projectManager?: User;
}

Project.init(
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    name: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    status: {
      type: DataTypes.STRING(50),
      allowNull: false,
      defaultValue: 'Planning',
      validate: {
        isIn: [['Planning', 'Active', 'Completed', 'Archived']],
      },
    },
    projectManagerId: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: {
        model: User,
        key: 'id',
      },
      onUpdate: 'CASCADE',
      onDelete: 'SET NULL',
    },
  },
  {
    sequelize,
    tableName: 'projects',
    timestamps: true,
  }
);

// Optional: define association here or in models/index.ts

export default Project;
