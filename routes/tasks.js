const express = require("express");
const { z } = require("zod");
const nodemailer = require("nodemailer");
const prisma = require("../config/database");
const { authenticate, requireAdmin } = require("../middleware/auth");

const router = express.Router();
router.use(authenticate);

async function notifyAssignee(task, assignee) {
  if (!process.env.SMTP_HOST) return;
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: false,
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined
  });
  await transporter.sendMail({
    from: process.env.EMAIL_FROM,
    to: assignee.email,
    subject: `New task assigned: ${task.title}`,
    text: `You have been assigned a task due ${task.dueDate.toISOString().slice(0, 10)}.`
  });
}

router.post("/", requireAdmin, async (req, res, next) => {
  try {
    const data = z.object({
      title: z.string().trim().min(2),
      description: z.string().trim().min(1),
      status: z.enum(["pending", "in_progress", "done"]).default("pending"),
      dueDate: z.coerce.date(),
      assigneeId: z.string().uuid()
    }).parse(req.body);
    const assignee = await prisma.user.findUnique({ where: { id: data.assigneeId } });
    if (!assignee) return res.status(404).json({ success: false, error: { message: "Assignee not found" } });
    const task = await prisma.task.create({
      data: { ...data, createdById: req.user.id },
      include: { assignee: true, createdBy: true, comments: true, files: true }
    });
    notifyAssignee(task, assignee).catch(console.error);
    res.status(201).json({ success: true, data: task });
  } catch (err) {
    next(err);
  }
});

router.get("/", async (req, res, next) => {
  try {
    const where = req.user.role === "admin" ? {} : { assigneeId: req.user.id };
    const tasks = await prisma.task.findMany({
      where,
      include: { assignee: true, createdBy: true, comments: true, files: true },
      orderBy: { createdAt: "desc" }
    });
    res.json({ success: true, data: tasks });
  } catch (err) {
    next(err);
  }
});

router.patch("/:id", async (req, res, next) => {
  try {
    const existing = await prisma.task.findUnique({ where: { id: req.params.id } });
    if (!existing) return res.status(404).json({ success: false, error: { message: "Task not found" } });
    if (req.user.role !== "admin" && existing.assigneeId !== req.user.id) {
      return res.status(403).json({ success: false, error: { message: "You can only update your own tasks" } });
    }
    const data = z.object({
      title: z.string().trim().min(2).optional(),
      description: z.string().trim().min(1).optional(),
      status: z.enum(["pending", "in_progress", "done"]).optional(),
      dueDate: z.coerce.date().optional(),
      assigneeId: z.string().uuid().optional()
    }).parse(req.body);
    if (data.assigneeId && req.user.role !== "admin") {
      return res.status(403).json({ success: false, error: { message: "Only admins can reassign tasks" } });
    }
    const task = await prisma.task.update({
      where: { id: req.params.id },
      data,
      include: { assignee: true, createdBy: true, comments: true, files: true }
    });
    res.json({ success: true, data: task });
  } catch (err) {
    next(err);
  }
});

router.delete("/:id", requireAdmin, async (req, res, next) => {
  try {
    await prisma.task.delete({ where: { id: req.params.id } });
    res.json({ success: true, data: { deleted: true } });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
