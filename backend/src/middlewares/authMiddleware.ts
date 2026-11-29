import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { User, IUser } from '../models/User.js';

export const JWT_SECRET = process.env.JWT_SECRET || 'secure-doc-workspace-secret-key-2026';

export interface AuthenticatedRequest extends Request {
  user?: IUser;
}

export const authenticateToken = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;

    if (!token) {
      res.status(401).json({ error: 'Authentication required. Please sign in.' });
      return;
    }

    let decoded: any;
    try {
      decoded = jwt.verify(token, JWT_SECRET);
    } catch (jwtErr) {
      res.status(401).json({ error: 'Session expired or invalid token. Please sign in again.' });
      return;
    }

    if (!decoded || !decoded.userId) {
      res.status(401).json({ error: 'Invalid token payload.' });
      return;
    }

    // REQUIREMENT 5.3: Role changes take effect immediately!
    // Fetch live user from MongoDB on every request rather than trusting stale JWT claims.
    const freshUser = await User.findById(decoded.userId).exec();

    if (!freshUser) {
      res.status(401).json({ error: 'User account no longer exists.' });
      return;
    }

    req.user = freshUser;
    next();
  } catch (error) {
    next(error);
  }
};

/**
 * Middleware ensuring only Admins can proceed
 */
export const requireAdmin = (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void => {
  if (!req.user || req.user.role !== 'Admin') {
    res.status(403).json({ error: 'Access denied. Administrator privileges required.' });
    return;
  }
  next();
};

/**
 * Middleware ensuring user is at least an Editor or Admin (not a Viewer)
 */
export const requireEditorOrAdmin = (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void => {
  if (!req.user || req.user.role === 'Viewer') {
    res.status(403).json({ error: 'Action denied. Viewers are not permitted to create or modify documents.' });
    return;
  }
  next();
};
