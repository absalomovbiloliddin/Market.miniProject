export function handleAsync(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

export function errorHandler(err, req, res, next) {
  console.error(err.stack);
  res.status(500).json({ 
    message: 'Server xatosi yuz berdi',
    ...(process.env.NODE_ENV === 'development' && { error: err.message })
  });
}

