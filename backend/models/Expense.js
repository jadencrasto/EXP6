const mongoose = require('mongoose');

const expenseSchema = new mongoose.Schema({
  userId:      { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  title:       { type: String, required: true },
  amount:      { type: Number, required: true },
  category:    { type: String, enum: ['Food', 'Transport', 'Shopping', 'Health', 'Education', 'Entertainment', 'Other'], required: true },
  paymentMode: { type: String, enum: ['Cash', 'Card', 'UPI', 'NetBanking'], required: true },
  date:        { type: Date, default: Date.now },
  note:        { type: String },
  isRecurring: { type: Boolean, default: false },
  recurringFrequency: { type: String, enum: ['Daily', 'Weekly', 'Monthly', 'None'], default: 'None' }
}, { timestamps: true });

module.exports = mongoose.model('Expense', expenseSchema);