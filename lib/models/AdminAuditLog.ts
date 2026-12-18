import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IAdminAuditLog extends Document {
  actor: string;
  scopes: string[];
  method: string;
  endpoint: string;
  idempotencyKey?: string;
  payloadHash?: string;
  dryRun: boolean;
  statusCode: number;
  ok: boolean;
  recordId?: string;
  responseSnapshot?: unknown;
  error?: string;
  durationMs: number;
  createdAt: Date;
}

const AdminAuditLogSchema = new Schema<IAdminAuditLog>(
  {
    actor: { type: String, required: true, index: true },
    scopes: [{ type: String }],
    method: { type: String, required: true },
    endpoint: { type: String, required: true, index: true },
    idempotencyKey: { type: String, index: true },
    payloadHash: { type: String },
    dryRun: { type: Boolean, default: false },
    statusCode: { type: Number, required: true },
    ok: { type: Boolean, required: true },
    recordId: { type: String, default: '' },
    responseSnapshot: { type: Schema.Types.Mixed, default: null },
    error: { type: String, default: '' },
    durationMs: { type: Number, default: 0 },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    collection: 'adminAuditLogs',
  }
);

AdminAuditLogSchema.index({ idempotencyKey: 1, endpoint: 1 }, { sparse: true });
AdminAuditLogSchema.index({ createdAt: -1 });

const AdminAuditLog: Model<IAdminAuditLog> =
  mongoose.models.AdminAuditLog ||
  mongoose.model<IAdminAuditLog>('AdminAuditLog', AdminAuditLogSchema);

export default AdminAuditLog;
