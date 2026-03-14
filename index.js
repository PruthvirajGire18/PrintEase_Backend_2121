// ✅ Load environment variables FIRST before any other requires
const dotenv = require("dotenv");
dotenv.config();

const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const User = require("./models/User");
const Order = require("./models/Order");
const adminRoutes = require("./routes/admin");
const paymentRoutes = require("./routes/payments");
const uploadRoutes = require("./routes/upload");
const trackRoutes = require("./routes/track");
const { authMiddleware } = require("./middlewares/authMiddleware");
const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Routes
app.use("/api/admin", adminRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api", uploadRoutes);

app.use("/api/track", trackRoutes);

// ----------------------
// Signup
// ----------------------
app.post("/api/signup", async (req, res) => {
  try {
    const { name, email, password, role } = req.body;
    if (!name || !email || !password || !role)
      return res.status(400).json({ message: "All fields required" });

    const existingUser = await User.findOne({ email });
    if (existingUser)
      return res.status(400).json({ message: "User already exists" });

    const hashedPassword = await bcrypt.hash(password, 10);
    const newUser = new User({ name, email, password: hashedPassword, role });
    await newUser.save();

    res.status(201).json({ message: "User registered successfully" });
  } catch (err) {
    console.error("Signup Error:", err);
    res.status(500).json({ message: "Signup failed" });
  }
});

// ----------------------
// Login
// ----------------------
app.post("/api/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    
    console.log("🔐 Login attempt for:", email);
    
    // Validate input
    if (!email || !password) {
      console.log("❌ Missing email or password");
      return res.status(400).json({ message: "Email and password are required" });
    }

    // Check if JWT_SECRET is configured
    if (!process.env.JWT_SECRET) {
      console.error("❌ JWT_SECRET is not configured");
      return res.status(500).json({ message: "Server configuration error" });
    }

    // Find user
    const user = await User.findOne({ email });
    if (!user) {
      console.log("❌ User not found:", email);
      return res.status(401).json({ message: "Invalid credentials" });
    }

    console.log("✅ User found, comparing password...");

    // Compare password
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      console.log("❌ Password mismatch for:", email);
      return res.status(401).json({ message: "Invalid credentials" });
    }

    console.log("✅ Password match, generating token...");

    // Generate JWT token
    const token = jwt.sign(
      { id: user._id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: "1h" }
    );

    console.log("✅ Login successful for:", email);

    res.json({
      success: true,
      message: "Login successful",
      token,
      user: { id: user._id, name: user.name, email: user.email, role: user.role },
    });
  } catch (err) {
    console.error("❌ Login Error:", err);
    res.status(500).json({ message: "Login failed", error: err.message });
  }
});

// ----------------------
// Get user's orders (for dashboard)
// ----------------------
app.get("/api/orders", authMiddleware, async (req, res) => {
  try {
    // Check if user is authenticated
    if (!req.user || !req.user.id) {
      console.error("❌ User not authenticated - req.user:", req.user);
      return res.status(401).json({ 
        success: false,
        error: "User not authenticated" 
      });
    }

    console.log("📋 Fetching orders for user ID:", req.user.id);
    console.log("📋 User role:", req.user.role);

    // Convert string ID to ObjectId if needed (Mongoose handles this automatically, but explicit conversion ensures compatibility)
    const userId = mongoose.Types.ObjectId.isValid(req.user.id) 
      ? new mongoose.Types.ObjectId(req.user.id) 
      : req.user.id;

    const orders = await Order.find({ userId: userId })
      .populate("userId", "name email")
      .sort({ createdAt: -1 });
    
    console.log("✅ Found", orders.length, "orders for user:", req.user.id);

    res.json({
      success: true,
      orders: orders || []
    });
  } catch (err) {
    console.error("❌ Get user orders error:", err);
    console.error("❌ Error stack:", err.stack);
    res.status(500).json({ 
      success: false,
      error: "Failed to fetch orders",
      message: err.message 
    });
  }
});

// MongoDB Connection
mongoose
  .connect(process.env.MONGO_URI)
  .then(() => {
    console.log("✅ MongoDB Connected");
    // Start server only after MongoDB connection is established
    app.listen(PORT, () =>
      console.log(`🚀 Server running on http://localhost:${PORT}`)
    );
  })
  .catch((err) => {
    console.error("❌ MongoDB Error:", err);
    process.exit(1);
  });
