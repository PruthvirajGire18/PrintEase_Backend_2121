const express = require("express");
const router = express.Router();
const Order = require("../models/Order");
const { authMiddleware } = require("../middlewares/authMiddleware");

// Admin middleware to check if user is admin
const adminMiddleware = (req, res, next) => {
  if (req.user && req.user.role === "admin") {
    next();
  } else {
    res.status(403).json({ error: "Forbidden: Admin access required" });
  }
};

// Get all orders (admin only)
router.get("/orders", authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const orders = await Order.find()
      .populate("userId", "name email")
      .sort({ createdAt: -1 });
    res.json({
      success: true,
      orders: orders
    });
  } catch (err) {
    console.error("Admin get orders error:", err);
    res.status(500).json({ message: "Failed to fetch orders" });
  }
});

// Get user's orders
router.get("/user-orders/:userId", authMiddleware, async (req, res) => {
  try {
    const { userId } = req.params;
    
    // Check if user is requesting their own orders or is admin
    if (req.user.id !== userId && req.user.role !== "admin") {
      return res.status(403).json({ error: "Forbidden" });
    }
    
    const orders = await Order.find({ userId })
      .populate("userId", "name email")
      .sort({ createdAt: -1 });
    
    res.json({
      success: true,
      orders: orders
    });
  } catch (err) {
    console.error("Get user orders error:", err);
    res.status(500).json({ message: "Failed to fetch user orders" });
  }
});

// Update order status (admin only)
router.put("/orders/:id/status", authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const { status } = req.body;
    
    // Validate status
    const validStatuses = ['pending', 'processing', 'ready', 'delivered'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ 
        success: false,
        message: "Invalid status. Must be one of: " + validStatuses.join(", ") 
      });
    }
    
    const order = await Order.findByIdAndUpdate(
      req.params.id,
      { orderStatus: status },
      { new: true }
    ).populate("userId", "name email");
    
    if (!order) {
      return res.status(404).json({ 
        success: false,
        message: "Order not found" 
      });
    }
    
    res.json({
      success: true,
      message: "Order status updated successfully",
      order: order
    });
  } catch (err) {
    console.error("Update order status error:", err);
    res.status(500).json({ message: "Failed to update status" });
  }
});

// Delete order (admin only)
router.delete("/orders/:id", authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const order = await Order.findByIdAndDelete(req.params.id);
    if (!order) {
      return res.status(404).json({ 
        success: false,
        message: "Order not found" 
      });
    }
    res.json({
      success: true,
      message: "Order deleted successfully"
    });
  } catch (err) {
    console.error("Delete order error:", err);
    res.status(500).json({ message: "Failed to delete order" });
  }
});

module.exports = router;
