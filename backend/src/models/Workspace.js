import mongoose from 'mongoose';
const { Schema } = mongoose;
const member = new Schema({ user: { type: Schema.Types.ObjectId, ref: 'User', required: true }, role: { type: String, enum: ['owner','admin','member'], required: true }, joinedAt: { type: Date, default: Date.now } }, { _id: false });
const invitation = new Schema({ user: { type: Schema.Types.ObjectId, ref: 'User', required: true }, email: { type: String, required: true }, role: { type: String, enum: ['admin','member'], required: true }, invitedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true }, expiresAt: { type: Date, required: true } });
const schema = new Schema({ name: { type: String, required: true, maxlength: 80 }, description: { type: String, default: '', maxlength: 500 }, members: { type: [member], required: true }, invitations: { type: [invitation], default: [] }, archivedAt: { type: Date, default: null } }, { timestamps: true, versionKey: false });
schema.index({ 'members.user': 1, archivedAt: 1 });
schema.index({ 'invitations.user': 1, archivedAt: 1 });
export const Workspace = mongoose.model('Workspace', schema);
