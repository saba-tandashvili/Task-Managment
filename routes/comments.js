const express = require("express");
const { z } = require("zod");
const prisma = require("../config/database");
const { authenticate } = require("../middleware/auth");

const router = express.Router();
router.use(authenticate);

async function canAccessTask(req, taskId) {
  const task = await prisma.task.findUnique({ where: { id: taskId } });
  if (!task) return { allowed: false, status: 404 };
  if (req.user.role !== "admin" && task.assigneeId !== req.user.id) {
    return { allowed: false, status: 403 };
  }
  return { allowed: true, task };
}

router.post("/:id/comments", async (req, res, next) => {
  try {
    const access = await canAccessTask(req, req.params.id);
    if (!access.allowed) return res.status(access.status).json({ success: false, error: { message: access.status === 404 ? "Task not found" : "Access denied" } });
    const data = z.object({ content: z.string().trim().min(1) }).parse(req.body);
    const comment = await prisma.comment.create({
      data: { taskId: req.params.id, userId: req.user.id, content: data.content },
      include: { user: { select: { id: true, name: true, email: true, avatar: true } } }
    });
    res.status(201).json({ success: true, data: comment });
  } catch (err) {
    next(err);
  }
});

router.get("/:id/comments", async (req, res, next) => {
  try {
    const access = await canAccessTask(req, req.params.id);
    if (!access.allowed) return res.status(access.status).json({ success: false, error: { message: access.status === 404 ? "Task not found" : "Access denied" } });
    const comments = await prisma.comment.findMany({
      where: { taskId: req.params.id },
      include: { user: { select: { id: true, name: true, email: true, avatar: true } } },
      orderBy: { createdAt: "asc" }
    });
    res.json({ success: true, data: comments });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
