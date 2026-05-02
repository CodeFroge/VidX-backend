// errorMiddleware.js

// --- Custom Error Classes ---
export class BadRequestError extends Error {
  constructor(message = "Bad Request") {
    super(message);
    this.name = "BadRequestError";
    this.statusCode = 400;
  }
}

export class NotFoundError extends Error {
  constructor(message = "Not Found") {
    super(message);
    this.name = "NotFoundError";
    this.statusCode = 404;
  }
}

// --- Not Found Middleware ---
export const notFound = (req, res, next) => {
  const error = new NotFoundError(`🔍 Not Found - ${req.originalUrl}`);
  res.status(404);
  next(error);
};

// --- Global Error Handler ---
export const errorHandler = (err, req, res, next) => {
  console.error("Error:", err.message);

  const statusCode = res.statusCode === 200 ? 500 : res.statusCode;
  res.status(statusCode).json({
    message: err.message,
    stack: process.env.NODE_ENV === "production" ? null : err.stack,
  });
};
