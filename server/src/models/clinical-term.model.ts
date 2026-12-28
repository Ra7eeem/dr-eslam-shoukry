import mongoose, { Schema, Document } from 'mongoose';
import { v4 as uuidv4 } from 'uuid';
import { transformOptions } from './base';

export type ClinicalTermCategory = 'complaint' | 'hpi' | 'investigation';

export interface IClinicalTerm extends Document {
  id: string;
  category: ClinicalTermCategory;
  text: string;
  normalizedText: string;
  usageCount: number;
  lastUsedAt: Date;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const ClinicalTermSchema = new Schema(
  {
    _id: { type: String, default: uuidv4 },
    category: {
      type: String,
      enum: ['complaint', 'hpi', 'investigation'],
      required: true,
      index: true,
    },
    text: { type: String, required: true, trim: true },
    normalizedText: { type: String, required: true, trim: true, lowercase: true },
    usageCount: { type: Number, default: 0 },
    lastUsedAt: { type: Date, default: Date.now },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, toJSON: transformOptions, toObject: transformOptions },
);

ClinicalTermSchema.index({ category: 1, normalizedText: 1 }, { unique: true });
ClinicalTermSchema.index({ category: 1, isActive: 1, usageCount: -1, lastUsedAt: -1 });

export const ClinicalTerm =
  mongoose.models.ClinicalTerm || mongoose.model<IClinicalTerm>('ClinicalTerm', ClinicalTermSchema);
