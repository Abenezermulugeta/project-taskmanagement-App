import jwt, { SignOptions } from 'jsonwebtoken';
import UserAttributes from '../models/user';

interface JwtPayload {
  id: number;
  role: 'Admin' | 'Project Manager' | 'Employee';
}

export const generateToken = (user: UserAttributes): string => {
  const payload: JwtPayload = {
    id: user.id,
    role: user.role,
  };

  const secret = process.env.JWT_SECRET as string; // ensure it's typed correctly
  const options: SignOptions = {
    expiresIn: (process.env.JWT_EXPIRES_IN || '1h') as jwt.SignOptions['expiresIn'],
  };

  return jwt.sign(payload, secret, options);
};

export const verifyToken = (token: string): JwtPayload => {
  const secret = process.env.JWT_SECRET as string;
  return jwt.verify(token, secret) as JwtPayload;
};
