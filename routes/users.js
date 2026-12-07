const express = require("express");
const { z } = require("zod");
const prisma = require("../config/database");
const { authenticate, requireAdmin } = require("../middleware/auth");

const router = express.Router();
router.use(authenticate);

router.get("/me", async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { id: true, name: true, email: true, role: true, department: true, avatar: true }
    });
    res.json({ success: true, data: user });
  } catch (err) {
    next(err);
  }
});

router.get("/", requireAdmin, async (req, res, next) => {
  try {
    const users = await prisma.user.findMany({
      select: { id: true, name: true, email: true, role: true, department: true, avatar: true },
      orderBy: { name: "asc" }
    });
    res.json({ success: true, data: users });
  } catch (err) {
    next(err);
  }
});

router.patch("/:id", async (req, res, next) => {
  try {
    if (req.user.role !== "admin" && req.user.id !== req.params.id) {
      return res.status(403).json({ success: false, error: { message: "You can only update your own profile" } });
    }
    const data = z.object({
      name: z.string().trim().min(2).optional(),
      department: z.string().optional().nullable(),
      avatar: z.string().optional().nullable()
    }).parse(req.body);
    const user = await prisma.user.update({
      where: { id: req.params.id },
      data,
      select: { id: true, name: true, email: true, role: true, department: true, avatar: true }
    });
    res.json({ success: true, data: user });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
