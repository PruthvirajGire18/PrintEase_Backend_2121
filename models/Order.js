const mongoose = require("mongoose");

const orderSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  orderNumber: { type: String, required: true, unique: true },
  files: [{
    filename: String,
    cloudinaryUrl: String,
    publicId: String,
    pages: Number,
    copies: Number,
    color: String,
    doubleSided: Boolean
  }],
  totalPages: { type: Number, required: true },
  totalAmount: { type: Number, required: true },
  paymentStatus: { 
    type: String, 
    enum: ['pending', 'paid', 'failed', 'refunded'], 
    default: 'pending' 
  },
  paymentId: String, // Razorpay payment ID
  razorpayOrderId: String,
  orderStatus: { 
    type: String, 
    enum: ['pending', 'processing', 'ready', 'delivered'], 
    default: 'processing' 
  },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

// Normalize orderNumber before saving (trim and uppercase)
orderSchema.pre('save', function(next) {
  if (this.isModified('orderNumber') || this.isNew) {
    this.orderNumber = this.orderNumber.trim().toUpperCase();
  }
  this.updatedAt = Date.now();
  next();
});

// Also normalize on findOneAndUpdate
orderSchema.pre('findOneAndUpdate', function(next) {
  if (this._update && this._update.orderNumber) {
    this._update.orderNumber = this._update.orderNumber.trim().toUpperCase();
  }
  next();
});

module.exports = mongoose.model("Order", orderSchema);
