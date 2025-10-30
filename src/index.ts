import express from 'express';
import { CartService } from './cart-service';
import { createApiRouter } from './api';
import { SalesforceCartClient } from './salesforce-client';

const PORT = process.env.PORT || 3001;
const TTL_MINUTES = parseInt(process.env.CONTEXT_TTL_MINUTES || '30', 10);

const salesforceClient = new SalesforceCartClient(TTL_MINUTES);
const cartService = new CartService(salesforceClient, TTL_MINUTES);

const app = express();

app.get('/health', (req, res) => {
  res.json({ status: 'healthy', timestamp: new Date().toISOString() });
});

app.use('/api', createApiRouter(cartService));

const server = app.listen(PORT, () => {
  console.log(`🚀 Telecom Cart API listening on port ${PORT}`);
  console.log(`📝 Health check: http://localhost:${PORT}/health`);
  console.log(`🛒 Cart API: http://localhost:${PORT}/api/cart`);
  console.log(`⏰ Context TTL: ${TTL_MINUTES} minutes`);
});

process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully...');
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});

export { app, cartService, salesforceClient };

