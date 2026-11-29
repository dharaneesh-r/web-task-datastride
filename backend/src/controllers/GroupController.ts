import { Response, NextFunction } from 'express';
import { Types } from 'mongoose';
import { Group } from '../models/Group.js';
import { User } from '../models/User.js';
import { AuthenticatedRequest } from '../middlewares/authMiddleware.js';
import { AuditService } from '../services/auditService.js';

export class GroupController {
  /**
   * List all groups (Admins or authenticated users)
   */
  static async listGroups(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const groups = await Group.find()
        .populate('members', 'name email role')
        .populate('createdBy', 'name')
        .sort({ name: 1 })
        .exec();

      res.json({ groups });
    } catch (err) {
      next(err);
    }
  }

  /**
   * Create a new user group (Admin only)
   */
  static async createGroup(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const user = req.user!;
      const { name, description } = req.body;

      if (!name || typeof name !== 'string' || !name.trim()) {
        res.status(400).json({ error: 'Group name is required.' });
        return;
      }

      const existing = await Group.findOne({ name: name.trim() });
      if (existing) {
        res.status(400).json({ error: 'A group with this name already exists.' });
        return;
      }

      const group = await Group.create({
        name: name.trim(),
        description: description || '',
        members: [],
        createdBy: user._id,
      });

      await AuditService.log({
        action: 'GROUP_CREATE',
        actor: user._id,
        targetGroup: group._id,
        details: { groupName: group.name },
        ip: req.ip,
      });

      res.status(201).json({
        message: 'Group created successfully.',
        group,
      });
    } catch (err) {
      next(err);
    }
  }

  /**
   * Add a member to a group (Admin only)
   */
  static async addMember(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const user = req.user!;
      const { groupId } = req.params;
      const { userId } = req.body;

      if (!Types.ObjectId.isValid(groupId) || !Types.ObjectId.isValid(userId)) {
        res.status(400).json({ error: 'Invalid group ID or user ID.' });
        return;
      }

      const group = await Group.findById(groupId);
      if (!group) {
        res.status(404).json({ error: 'Group not found.' });
        return;
      }

      const targetUser = await User.findById(userId);
      if (!targetUser) {
        res.status(404).json({ error: 'User not found.' });
        return;
      }

      const alreadyMember = group.members.some((m) => m.toString() === userId);
      if (alreadyMember) {
        res.status(400).json({ error: 'User is already a member of this group.' });
        return;
      }

      group.members.push(new Types.ObjectId(userId));
      await group.save();
      await group.populate('members', 'name email role');

      await AuditService.log({
        action: 'GROUP_MEMBER_ADD',
        actor: user._id,
        targetGroup: group._id,
        targetUser: targetUser._id,
        details: { groupName: group.name, userName: targetUser.name },
        ip: req.ip,
      });

      res.json({
        message: `${targetUser.name} added to group ${group.name}.`,
        group,
      });
    } catch (err) {
      next(err);
    }
  }

  /**
   * Remove a member from a group (Admin only)
   * Takes effect immediately on the user's next request!
   */
  static async removeMember(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const user = req.user!;
      const { groupId, userId } = req.params;

      if (!Types.ObjectId.isValid(groupId) || !Types.ObjectId.isValid(userId)) {
        res.status(400).json({ error: 'Invalid group ID or user ID.' });
        return;
      }

      const group = await Group.findById(groupId);
      if (!group) {
        res.status(404).json({ error: 'Group not found.' });
        return;
      }

      group.members = group.members.filter((m) => m.toString() !== userId);
      await group.save();
      await group.populate('members', 'name email role');

      await AuditService.log({
        action: 'GROUP_MEMBER_REMOVE',
        actor: user._id,
        targetGroup: group._id,
        targetUser: userId,
        details: { groupName: group.name, userId },
        ip: req.ip,
      });

      res.json({
        message: 'Member removed from group.',
        group,
      });
    } catch (err) {
      next(err);
    }
  }

  /**
   * Delete a group (Admin only)
   */
  static async deleteGroup(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const { groupId } = req.params;

      if (!Types.ObjectId.isValid(groupId)) {
        res.status(400).json({ error: 'Invalid group ID.' });
        return;
      }

      await Group.findByIdAndDelete(groupId);
      res.json({ message: 'Group deleted successfully.' });
    } catch (err) {
      next(err);
    }
  }
}
