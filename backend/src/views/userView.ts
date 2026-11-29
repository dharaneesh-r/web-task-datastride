import { IUser } from '../models/User.js';

export class UserView {
  static formatOne(user: IUser) {
    return {
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      createdAt: user.createdAt,
    };
  }

  static formatMany(users: IUser[]) {
    return users.map((u) => this.formatOne(u));
  }
}
