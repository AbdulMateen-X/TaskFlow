import mongoose from 'mongoose';
import { taskStatuses, taskPriorities } from '../utils/tasks.js';
const { Schema } = mongoose;
const subtask = new Schema({ title: { type: String, required: true, maxlength: 120 }, done: { type: Boolean, default: false } });
const schema = new Schema({
  workspace: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true },
  project: { type: Schema.Types.ObjectId, ref: 'Project', required: true },
  title: { type: String, required: true, maxlength: 140 },
  description: { type: String, default: '', maxlength: 2000 },
  status: { type: String, enum: taskStatuses, default: 'todo' },
  priority: { type: String, enum: taskPriorities, default: 'medium' },
  assignee: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  dueDate: { type: String, default: null },
  labels: { type: [String], default: [] },
  subtasks: { type: [subtask], default: [] },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  archivedAt: { type: Date, default: null },
  revision: { type: Number, default: 0, required: true }
}, { timestamps: true, versionKey: false });
schema.index({ workspace: 1, project: 1, archivedAt: 1, status: 1, updatedAt: -1, _id: -1 });
schema.index({ workspace: 1, archivedAt: 1, project: 1 });
schema.index({ workspace: 1, project: 1, archivedAt: 1, updatedAt: -1, _id: -1 });
schema.index({ assignee: 1, archivedAt: 1, updatedAt: -1, _id: -1 });
export const Task = mongoose.model('Task', schema);
