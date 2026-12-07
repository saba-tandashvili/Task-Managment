const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { z } = require("zod");
const prisma = require("../config/database");
const { authenticate, requireAdmin } = require("../middleware/auth");

const router = express.Router();

router.post("/register", async (req, res, next) => {
  try {
    const userCount = await prisma.user.count();
    if (userCount > 0) {
      const header = req.headers.authorization;
      if (!header || !header.startsWith("Bearer ")) {
        return res.status(401).json({ success: false, error: { message: "Authentication required" } });
      }
      let payload;
      try {
        payload = jwt.verify(header.slice(7), process.env.JWT_SECRET);
      } catch {
        return res.status(401).json({ success: false, error: { message: "Invalid or expired token" } });
      }
      if (payload.role !== "admin") {
        return res.status(403).json({ success: false, error: { message: "Admin access required" } });
      }
    }
    const data = z.object({
      name: z.string().trim().min(2),
      email: z.string().email(),
      password: z.string().min(6),
      role: z.enum(["admin", "employee"]).default("employee"),
      department: z.string().optional(),
      avatar: z.string().optional()
    }).parse(req.body);
    const password = await bcrypt.hash(data.password, 12);
    const user = await prisma.user.create({ data: { ...data, password } });
    res.status(201).json({
      success: true,
      data: { id: user.id, name: user.name, email: user.email, role: user.role, department: user.department, avatar: user.avatar }
    });
  } catch (err) {
    next(err);
  }
});

router.post("/login", async (req, res, next) => {
  try {
    const data = z.object({
      email: z.string().email(),
      password: z.string().min(1)
    }).parse(req.body);
    const user = await prisma.user.findUnique({ where: { email: data.email } });
    if (!user || !(await bcrypt.compare(data.password, user.password))) {
      return res.status(401).json({ success: false, error: { message: "Invalid email or password" } });
    }
    const token = jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || "7d" });
    res.json({
      success: true,
      data: {
        token,
        user: { id: user.id, name: user.name, email: user.email, role: user.role, department: user.department, avatar: user.avatar }
      }
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
