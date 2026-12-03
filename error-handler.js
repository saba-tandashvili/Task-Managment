function errorHandler(err, req, res, next) {
  if (err?.code === "P2025") {
    return res.status(404).json({ success: false, error: { message: "Resource not found" } });
  }
  if (err?.code === "P2002") {
    return res.status(409).json({ success: false, error: { message: "A record with this value already exists" } });
  }
  if (err?.name === "ZodError") {
    return res.status(400).json({
      success: false,
      error: { message: "Validation failed", details: err.issues }
    });
  }
  console.error(err);
  res.status(err.status || 500).json({
    success: false,
    error: { message: err.status ? err.message : "Internal server error" }
  });
}

module.exports = errorHandler;
