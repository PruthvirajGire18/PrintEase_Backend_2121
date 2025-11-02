const express = require("express");
const router = express.Router();
const Order = require("../models/Order");

// Track order by orderNumber
router.get("/:orderNumber", async (req, res) => {
  try {
    // Trim and decode the order number from URL, then normalize to uppercase
    let searchOrderNumber = decodeURIComponent(req.params.orderNumber).trim().toUpperCase();
    
    console.log("🔍 Tracking order:", searchOrderNumber);
    
    // Search for order with case-insensitive match
    // This handles both new orders (uppercase from model) and existing orders (may be mixed case)
    const order = await Order.findOne({ 
      orderNumber: { $regex: new RegExp(`^${searchOrderNumber.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, "i") }
    })
      .populate("userId", "name email")
      .select("-__v");
    
    if (!order) {
      console.log("❌ Order not found:", searchOrderNumber);
      
      return res.status(404).json({ 
        success: false,
        error: "Order not found with this Order Number. Please verify the Order Number and try again."
      });
    }
    
    console.log("✅ Order found:", order.orderNumber);
    
    res.json({
      success: true,
      order: order
    });
  } catch (err) {
    console.error("❌ Track order error:", err);
    console.error("Error stack:", err.stack);
    res.status(500).json({ 
      success: false,
      error: "Server error",
      message: err.message 
    });
  }
});

module.exports = router;
