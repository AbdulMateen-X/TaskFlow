import mongoose from 'mongoose';
const { Schema } = mongoose;
const schema = new Schema({ workspace: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true }, name: { type: String, required: true, maxlength: 100 }, description: { type: String, default: '', maxlength: 1000 }, status: { type: String, enum: ['planned','active','completed'], default: 'planned' }, createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true }, archivedAt: { type: Date, default: null } }, { timestamps: true, versionKey: false });
schema.index({ workspace: 1, archivedAt: 1, updatedAt: -1 });
export const Project = mongoose.model('Project', schema);
