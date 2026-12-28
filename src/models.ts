import { Schema, model } from 'mongoose';

const party = { name: String, companyName: String, email: String, phone: String, address: String, website: String, logo: String };

export const Invoice = model('Invoice', new Schema({
  invoiceNumber: { type: String, required: true, unique: true },
  shareToken: { type: String, required: true, unique: true },
  shareEnabled: { type: Boolean, default: true },
  business: party,
  client: party,
  currency: { type: String, enum: ['BDT', 'USD'], default: 'BDT' },
  items: [{ _id: false, description: String, quantity: Number, rate: Number, amount: Number }],
  subtotal: Number,
  discount: { type: { type: String }, value: Number, amount: Number },
  tax: { enabled: Boolean, label: String, rate: Number, amount: Number },
  additionalCharge: { enabled: Boolean, label: String, amount: Number },
  total: Number,
  issueDate: Date,
  dueDate: Date,
  notes: String,
  paymentInstructions: String,
  terms: String,
  status: { type: String, enum: ['draft', 'sent', 'paid', 'overdue', 'cancelled'], default: 'draft', index: true },
}, { timestamps: true }));

export const Settings = model('BusinessSettings', new Schema({
  _id: { type: String, default: 'business' },
  name: { type: String, default: 'Digital Tech Loop' },
  email: String, phone: String, address: String, website: String, logo: String,
  defaultCurrency: { type: String, default: 'BDT' },
  paymentInstructions: String, notes: String, terms: String,
}));

export const Counter = model('Counter', new Schema({ _id: String, seq: Number }));
