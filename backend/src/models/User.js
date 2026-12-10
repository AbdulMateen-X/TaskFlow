import mongoose from 'mongoose';
const schema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  email: { type: String, required: true, trim: true, lowercase: true, unique: true, maxlength: 254 },
  passwordHash: { type: String, required: true, select: false },
  authVersion: { type: Number, default: 0, select: false },
  resetHash: { type: String, select: false },
  resetExpires: { type: Date, select: false }
}, { timestamps: true, versionKey: false });
schema.index({ resetHash: 1 }, { sparse: true });
export const User = mongoose.model('User', schema);
export const publicUser = (user) => ({ id: String(user._id), name: user.name, email: user.email, createdAt: user.createdAt });
