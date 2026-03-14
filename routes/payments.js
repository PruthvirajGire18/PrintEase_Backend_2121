const express = require("express");

const router = express.Router();
const { authMiddleware } = require("../middlewares/authMiddleware");
const { normalizeFilesData, calculateOrderTotals } = require("../config/orderPricing");
const { getRazorpayInstance, isRazorpayConfigured } = require("../config/razorpay");

router.post("/order", authMiddleware, async (req, res) => {
  try {
    if (!isRazorpayConfigured()) {
      return res.status(500).json({
        success: false,
        message:
          "Razorpay is not configured. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to the backend environment.",
      });
    }

    const filesData = normalizeFilesData(req.body.filesData);
    const { totalAmount } = calculateOrderTotals(filesData);
    const razorpay = getRazorpayInstance();

    const order = await razorpay.orders.create({
      amount: totalAmount * 100,
      currency: "INR",
      receipt: `printease_${Date.now()}`,
      notes: {
        userId: String(req.user.id),
        fileCount: String(filesData.length),
      },
    });

    return res.json({
      success: true,
      key: process.env.RAZORPAY_KEY_ID,
      order: {
        id: order.id,
        amount: order.amount,
        currency: order.currency,
      },
    });
  } catch (err) {
    const isValidationError =
      err.message?.includes("Invalid") || err.message?.includes("At least one file");

    console.error("Create payment order error:", err);

    return res.status(isValidationError ? 400 : 500).json({
      success: false,
      message: isValidationError
        ? err.message
        : "Unable to create payment order at the moment",
    });
  }
});

module.exports = router;
