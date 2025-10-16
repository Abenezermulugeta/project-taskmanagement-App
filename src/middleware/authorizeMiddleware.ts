import { Response, NextFunction } from 'express';
import { AuthenticatedRequest } from './authMiddleware'; // Import our extended Request type

type Role = 'Admin' | 'Project Manager' | 'Employee';

const authorize = (roles: Role[]) => {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Not authenticated' });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ message: `Forbidden: ${req.user.role} does not have access to this resource` });
    }
    next();
  };
};

export { authorize };