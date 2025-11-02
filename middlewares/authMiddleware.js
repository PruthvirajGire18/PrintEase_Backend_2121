const jwt = require("jsonwebtoken");

// Get JWT_SECRET at runtime, not at module load time
// This ensures dotenv.config() has already run
const getJWTSecret = () => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    console.error("❌ JWT_SECRET is not configured in environment variables");
  }
  return secret;
};

exports.authMiddleware = (req, res, next) => {
  // Get token from Authorization header (support both lowercase and uppercase)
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

  const JWT_SECRET = getJWTSecret();
  
  if (!JWT_SECRET) {
    console.error("❌ JWT_SECRET is not configured");
    return res.status(500).json({ 
      success: false,
      error: "Server configuration error" 
    });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    console.error("Token verification error:", err.message);
    return res.status(401).json({ 
      success: false,
      error: "Invalid or expired token" 
    });
  }
};
