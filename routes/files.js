const express = require("express");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const prisma = require("../config/database");
const { authenticate } = require("../middleware/auth");

const router = express.Router();
router.use(authenticate);

const uploadDir = path.join(__dirname, "..", "uploads");
fs.mkdirSync(uploadDir, { recursive: true });
const upload = multer({
  dest: uploadDir,
  limits: { fileSize: 10 * 1024 * 1024 }
});

async function canAccessTask(req, taskId) {
  const task = await prisma.task.findUnique({ where: { id: taskId } });
  if (!task) return { allowed: false, status: 404 };
  if (req.user.role !== "admin" && task.assigneeId !== req.user.id) {
    return { allowed: false, status: 403 };
  }
  return { allowed: true };
}

router.post("/:id/files", upload.single("file"), async (req, res, next) => {
  try {
    const access = await canAccessTask(req, req.params.id);
    if (!access.allowed) {
      if (req.file) fs.unlinkSync(req.file.path);
      return res.status(access.status).json({ success: false, error: { message: access.status === 404 ? "Task not found" : "Access denied" } });
    }
    if (!req.file) return res.status(400).json({ success: false, error: { message: "File is required" } });
    const file = await prisma.taskFile.create({
      data: {
        taskId: req.params.id,
        filename: req.file.originalname,
        url: `/uploads/${req.file.filename}`,
        uploadedBy: req.user.id
      }
    });
    res.status(201).json({ success: true, data: file });
  } catch (err) {
    if (req.file) fs.unlinkSync(req.file.path);
    next(err);
  }
});

router.get("/:id/files", async (req, res, next) => {
  try {
    const access = await canAccessTask(req, req.params.id);
    if (!access.allowed) return res.status(access.status).json({ success: false, error: { message: access.status === 404 ? "Task not found" : "Access denied" } });
    const files = await prisma.taskFile.findMany({
      where: { taskId: req.params.id },
      orderBy: { uploadedAt: "desc" }
    });
    res.json({ success: true, data: files });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
