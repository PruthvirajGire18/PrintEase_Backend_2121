const express = require("express");
const router = express.Router();
const jwt = require("jsonwebtoken");
const { parser } = require("../config/cloudinary");
const Order = require("../models/Order");

// Generate unique order number
const generateOrderNumber = () => {
  const date = new Date();
  const dateStr = date.toISOString().slice(0, 10).replace(/-/g, '');
  const randomStr = Math.floor(100000 + Math.random() * 900000);
  return `ORDER-${dateStr}-${randomStr}`;
};

// ✅ Upload Route - handles multiple files with per-file settings
router.post("/upload", parser.array("files", 10), async (req, res) => {
  try {
    // Authenticate user
    let token = req.headers["authorization"] || req.headers["Authorization"];
    if (!token) {
      return res.status(401).json({ 
        success: false,
        error: "Unauthorized - No token provided" 
      });
    }

    // Remove "Bearer " prefix if present
    if (token.startsWith("Bearer ")) {
      token = token.substring(7);
    }

    if (!process.env.JWT_SECRET) {
      console.error("❌ JWT_SECRET is not configured");
      return res.status(500).json({ 
        success: false,
        error: "Server configuration error" 
      });
    }

    let user;
    try {
      user = jwt.verify(token, process.env.JWT_SECRET);
    } catch (err) {
      console.error("Token verification error:", err.message);
      return res.status(401).json({ 
        success: false,
        error: "Invalid or expired token" 
      });
    }

    // Check if files were uploaded
    if (!req.files || req.files.length === 0) {
      console.log("❌ No files uploaded");
      return res.status(400).json({ 
        success: false, 
        message: "No files uploaded" 
      });
    }

    console.log("✅ Files uploaded:", req.files.length);
    console.log("📦 Body:", req.body);

    // Parse filesData JSON string
    let filesData;
    try {
      filesData = JSON.parse(req.body.filesData);
      console.log("✅ Parsed filesData:", filesData);
    } catch (err) {
      console.log("❌ Error parsing filesData:", err.message);
      return res.status(400).json({ 
        success: false, 
        message: "Invalid filesData format: " + err.message
      });
    }

    // Check if paymentId is provided
    if (!req.body.paymentId) {
      return res.status(400).json({ 
        success: false, 
        message: "Payment ID is required" 
      });
    }

    // Validate that number of files matches filesData length
    if (req.files.length !== filesData.length) {
      return res.status(400).json({ 
        success: false, 
        message: "Number of files doesn't match metadata" 
      });
    }

    // Calculate total pages and amount for each file
    let totalPages = 0;
    let totalAmount = 0;
    const files = [];

    req.files.forEach((file, index) => {
      const fileInfo = filesData[index];
      
      // Calculate price per page based on color mode
      const pricePerPage = fileInfo.color === 'color' ? 5 : 2; // ₹5 for color, ₹2 for BW
      const fileAmount = fileInfo.pages * fileInfo.copies * pricePerPage;

      totalPages += fileInfo.pages;
      totalAmount += fileAmount;

      files.push({
        filename: file.originalname,
        cloudinaryUrl: file.path,
        publicId: file.public_id,
        pages: fileInfo.pages,
        copies: fileInfo.copies,
        color: fileInfo.color,
        doubleSided: fileInfo.doubleSided
      });
    });

    // Generate unique order number (already in uppercase format)
    let orderNumber = generateOrderNumber().toUpperCase().trim();

    // Create new order in database
    const newOrder = await Order.create({
      userId: user.id,
      orderNumber: orderNumber,
      files: files,
      totalPages: totalPages,
      totalAmount: totalAmount,
      paymentStatus: 'paid',
      paymentId: req.body.paymentId,
      orderStatus: 'processing'
    });

    console.log("✅ Order created successfully:", orderNumber);

    res.status(201).json({
      success: true,
      message: "Files uploaded successfully",
      order: {
        orderNumber: newOrder.orderNumber,
        _id: newOrder._id,
        orderStatus: newOrder.orderStatus,
        paymentStatus: newOrder.paymentStatus,
        totalAmount: newOrder.totalAmount,
        totalPages: newOrder.totalPages
      }
    });
  } catch (err) {
    console.error("❌ Upload Error:", err);
    
    // Handle duplicate order number error
    if (err.code === 11000) {
      return res.status(500).json({
        success: false,
        message: "Order number conflict, please try again",
        error: err.message,
      });
    }

    res.status(500).json({
      success: false,
      message: "Upload failed",
      error: err.message,
    });
  }
});

module.exports = router;
