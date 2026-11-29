import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { User, IUser } from '../models/User.js';
import { JWT_SECRET, AuthenticatedRequest } from '../middlewares/authMiddleware.js';
import { UserView } from '../views/userView.js';

export class AuthController {
  /**
   * Generates a signed JWT token
   */
  private static generateToken(user: IUser): string {
    return jwt.sign(
      {
        userId: user._id.toString(),
        email: user.email,
        role: user.role,
      },
      JWT_SECRET,
      { expiresIn: '7d' }
    );
  }

  /**
   * Password login
   */
  static async login(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { email, password } = req.body;

      if (!email || !password) {
        res.status(400).json({ error: 'Email and password are required.' });
        return;
      }

      const user = await User.findOne({ email: email.toLowerCase().trim() });
      if (!user) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }

      const isMatch = await user.comparePassword(password);
      if (!isMatch) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }

      const token = AuthController.generateToken(user);

      res.json({
        token,
        user: UserView.formatOne(user),
      });
    } catch (err) {
      next(err);
    }
  }

  /**
   * Quick demo switcher login (Alice, Bob, Charlie, David)
   */
  static async demoLogin(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { name } = req.body; // 'Alice' | 'Bob' | 'Charlie' | 'David'
      if (!name) {
        res.status(400).json({ error: 'User name is required for demo login.' });
        return;
      }

      const user = await User.findOne({ name: new RegExp(`^${name}$`, 'i') });
      if (!user) {
        res.status(404).json({ error: `Demo user '${name}' not found. Please run seed script.` });
        return;
      }

      const token = AuthController.generateToken(user);

      res.json({
        token,
        user: UserView.formatOne(user),
      });
    } catch (err) {
      next(err);
    }
  }

  /**
   * Get current authenticated user profile
   */
  static async me(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Not authenticated.' });
        return;
      }

      res.json({
        user: UserView.formatOne(req.user),
      });
    } catch (err) {
      next(err);
    }
  }
}
