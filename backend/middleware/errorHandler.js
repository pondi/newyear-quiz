function errorHandler(err, req, res, next) {
  console.error('Error occurred:', err);

  // Default error status
  const status = err.status || err.statusCode || 500;

  // Don't leak error details in production
  const message = process.env.NODE_ENV === 'production'
    ? 'An error occurred'
    : err.message;

  const response = {
    error: message
  };

  // Include stack trace in development
  if (process.env.NODE_ENV !== 'production' && err.stack) {
    response.stack = err.stack;
  }

  res.status(status).json(response);
}

module.exports = errorHandler;
