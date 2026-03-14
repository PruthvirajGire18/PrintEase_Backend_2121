const crypto = require("crypto");
const express = require("express");

const { parser } = require("../config/cloudinary");
const { calculateOrderTotals, normalizeFilesData } = require("../config/orderPricing");
const { authMiddleware } = require("../middlewares/authMiddleware");
const Order = require("../models/Order");

const router = express.Router();
const uploadFiles = parser.array("files", 10);

const generateOrderNumber = () => {
  const date = new Date();
  const dateStr = date.toISOString().slice(0, 10).replace(/-/g, "");
  const randomStr = Math.floor(100000 + Math.random() * 900000);
  return `ORDER-${dateStr}-${randomStr}`;
};

router.post("/upload", authMiddleware, (req, res) => {
  uploadFiles(req, res, async (uploadError) => {
    if (uploadError) {
      console.error("File upload middleware error:", uploadError);
      return res.status(uploadError.statusCode || 500).json({
        success: false,
        message: uploadError.message || "File upload failed before order creation",
        error: uploadError.name || "UploadMiddlewareError",
      });
    }

    try {
      if (!req.files || req.files.length === 0) {
        return res.status(400).json({
          success: false,
          message: "No files uploaded",
        });
      }

      let filesData;

      try {
        filesData = normalizeFilesData(JSON.parse(req.body.filesData));
      } catch (err) {
        return res.status(400).json({
          success: false,
          message: `Invalid filesData format: ${err.message}`,
        });
      }

      if (!req.body.paymentId || !req.body.razorpayOrderId || !req.body.razorpaySignature) {
        return res.status(400).json({
          success: false,
          message: "Payment verification details are required",
        });
      }

      if (req.files.length !== filesData.length) {
        return res.status(400).json({
          success: false,
          message: "Number of files doesn't match metadata",
        });
      }

      if (!process.env.RAZORPAY_KEY_SECRET) {
        return res.status(500).json({
          success: false,
          message: "Razorpay is not configured on the server",
        });
      }

      const generatedSignature = crypto
        .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
        .update(`${req.body.razorpayOrderId}|${req.body.paymentId}`)
        .digest("hex");

      if (generatedSignature !== req.body.razorpaySignature) {
        return res.status(400).json({
          success: false,
          message: "Payment signature verification failed",
        });
      }

      const { totalPages, totalAmount } = calculateOrderTotals(filesData);
      const files = req.files.map((file, index) => {
        const fileInfo = filesData[index];

        return {
          filename: file.originalname,
          cloudinaryUrl: file.path,
          publicId: file.public_id,
          pages: fileInfo.pages,
          copies: fileInfo.copies,
          color: fileInfo.color,
          doubleSided: fileInfo.doubleSided,
        };
      });

      const newOrder = await Order.create({
        userId: req.user.id,
        orderNumber: generateOrderNumber().toUpperCase().trim(),
        files,
        totalPages,
        totalAmount,
        paymentStatus: "paid",
        paymentId: req.body.paymentId,
        razorpayOrderId: req.body.razorpayOrderId,
        orderStatus: "processing",
      });

      return res.status(201).json({
        success: true,
        message: "Files uploaded successfully",
        order: {
          orderNumber: newOrder.orderNumber,
          _id: newOrder._id,
          orderStatus: newOrder.orderStatus,
          paymentStatus: newOrder.paymentStatus,
          totalAmount: newOrder.totalAmount,
          totalPages: newOrder.totalPages,
        },
      });
    } catch (err) {
      console.error("Upload error:", err);

      if (err.code === 11000) {
        return res.status(500).json({
          success: false,
          message: "Order number conflict, please try again",
          error: err.message,
        });
      }

      return res.status(500).json({
        success: false,
        message: "Upload failed",
        error: err.message,
      });
    }
  });
});

module.exports = router;
