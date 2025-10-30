
import request from 'supertest';
import express from 'express';
import { SalesforceCartClient } from '../src/salesforce-client';
import { CartService } from '../src/cart-service';
import { createApiRouter } from '../src/api';

describe('API Endpoints', () => {
  let app: express.Application;
  let cartService: CartService;
  let salesforceClient: SalesforceCartClient;

  beforeEach(() => {
    salesforceClient = new SalesforceCartClient(30);
    cartService = new CartService(salesforceClient, 30);
    
    app = express();
    app.use('/api', createApiRouter(cartService));
  });

  describe('GET /api/cart', () => {
    it('should return empty cart for new account', async () => {
      const response = await request(app)
        .get('/api/cart?accountId=test_user')
        .expect(200);

      expect(response.body).toMatchObject({
        accountId: 'test_user',
        items: [],
        subtotal: 0,
        tax: 0,
        total: 0,
      });
    });

    it('should return 400 when accountId is missing', async () => {
      const response = await request(app)
        .get('/api/cart')
        .expect(400);

      expect(response.body).toMatchObject({
        error: {
          code: 'INVALID_INPUT',
          message: 'accountId is required',
        },
      });
    });

    it('should return 400 for invalid accountId format', async () => {
      const response = await request(app)
        .get('/api/cart?accountId=invalid@account')
        .expect(400);

      expect(response.body).toMatchObject({
        error: {
          code: 'INVALID_INPUT',
          message: expect.stringContaining('alphanumeric'),
        },
      });
    });

    it('should return cart with existing items', async () => {
      await request(app)
        .post('/api/cart/items')
        .send({
          accountId: 'test_user',
          productId: 'prod_phone',
          productName: 'iPhone 15',
          quantity: 1,
          price: 999.99,
        })
        .expect(201);

      const response = await request(app)
        .get('/api/cart?accountId=test_user')
        .expect(200);

      expect(response.body.items).toHaveLength(1);
      expect(response.body.items[0].productName).toBe('iPhone 15');
    });
  });

  describe('POST /api/cart/items', () => {
    it('should add item to cart successfully', async () => {
      const response = await request(app)
        .post('/api/cart/items')
        .send({
          accountId: 'test_user',
          productId: 'prod_phone',
          productName: 'iPhone 15',
          quantity: 1,
          price: 999.99,
        })
        .expect(201);

      expect(response.body.items).toHaveLength(1);
      expect(response.body.items[0]).toMatchObject({
        productId: 'prod_phone',
        productName: 'iPhone 15',
        quantity: 1,
        price: 999.99,
      });
    });

    it('should add item with telecom attributes', async () => {
      const response = await request(app)
        .post('/api/cart/items')
        .send({
          accountId: 'test_user',
          productId: 'prod_phone',
          productName: 'Smartphone X',
          quantity: 1,
          price: 799.99,
          attributes: {
            phoneNumber: '+1-555-0123',
            planType: 'postpaid',
            contractMonths: 24,
          },
        })
        .expect(201);

      expect(response.body.items[0].attributes).toMatchObject({
        phoneNumber: '+1-555-0123',
        planType: 'postpaid',
        contractMonths: 24,
      });
    });

    it('should return 400 when accountId is missing', async () => {
      const response = await request(app)
        .post('/api/cart/items')
        .send({
          productId: 'prod_phone',
          productName: 'iPhone 15',
          quantity: 1,
          price: 999.99,
        })
        .expect(400);

      expect(response.body.error.code).toBe('INVALID_INPUT');
      expect(response.body.error.message).toContain('accountId');
    });

    it('should return 400 when productId is missing', async () => {
      const response = await request(app)
        .post('/api/cart/items')
        .send({
          accountId: 'test_user',
          productName: 'iPhone 15',
          quantity: 1,
          price: 999.99,
        })
        .expect(400);

      expect(response.body.error.message).toContain('productId');
    });

    it('should return 400 when productName is missing', async () => {
      const response = await request(app)
        .post('/api/cart/items')
        .send({
          accountId: 'test_user',
          productId: 'prod_phone',
          quantity: 1,
          price: 999.99,
        })
        .expect(400);

      expect(response.body.error.message).toContain('productName');
    });

    it('should return 400 when quantity is missing', async () => {
      const response = await request(app)
        .post('/api/cart/items')
        .send({
          accountId: 'test_user',
          productId: 'prod_phone',
          productName: 'iPhone 15',
          price: 999.99,
        })
        .expect(400);

      expect(response.body.error.message).toContain('quantity');
    });

    it('should return 400 when quantity is zero', async () => {
      const response = await request(app)
        .post('/api/cart/items')
        .send({
          accountId: 'test_user',
          productId: 'prod_phone',
          productName: 'iPhone 15',
          quantity: 0,
          price: 999.99,
        })
        .expect(400);

      expect(response.body.error.message).toContain('greater than 0');
    });

    it('should return 400 when quantity is negative', async () => {
      const response = await request(app)
        .post('/api/cart/items')
        .send({
          accountId: 'test_user',
          productId: 'prod_phone',
          productName: 'iPhone 15',
          quantity: -1,
          price: 999.99,
        })
        .expect(400);

      expect(response.body.error.message).toContain('greater than 0');
    });

    it('should return 400 when quantity is not an integer', async () => {
      const response = await request(app)
        .post('/api/cart/items')
        .send({
          accountId: 'test_user',
          productId: 'prod_phone',
          productName: 'iPhone 15',
          quantity: 1.5,
          price: 999.99,
        })
        .expect(400);

      expect(response.body.error.message).toContain('integer');
    });

    it('should return 400 when price is missing', async () => {
      const response = await request(app)
        .post('/api/cart/items')
        .send({
          accountId: 'test_user',
          productId: 'prod_phone',
          productName: 'iPhone 15',
          quantity: 1,
        })
        .expect(400);

      expect(response.body.error.message).toContain('price');
    });

    it('should return 400 when price is negative', async () => {
      const response = await request(app)
        .post('/api/cart/items')
        .send({
          accountId: 'test_user',
          productId: 'prod_phone',
          productName: 'iPhone 15',
          quantity: 1,
          price: -100,
        })
        .expect(400);

      expect(response.body.error.message).toContain('non-negative');
    });

    it('should return 400 for invalid planType', async () => {
      const response = await request(app)
        .post('/api/cart/items')
        .send({
          accountId: 'test_user',
          productId: 'prod_phone',
          productName: 'iPhone 15',
          quantity: 1,
          price: 999.99,
          attributes: {
            planType: 'invalid_type',
          },
        })
        .expect(400);

      expect(response.body.error.message).toContain('prepaid');
      expect(response.body.error.message).toContain('postpaid');
    });

    it('should return 400 when productId exceeds max length', async () => {
      const longProductId = 'a'.repeat(256);
      
      const response = await request(app)
        .post('/api/cart/items')
        .send({
          accountId: 'test_user',
          productId: longProductId,
          productName: 'Phone',
          quantity: 1,
          price: 999.99,
        })
        .expect(400);

      expect(response.body.error.message).toContain('255 characters');
    });
  });

  describe('PATCH /api/cart/items/:itemId', () => {
    it('should update item quantity', async () => {
      const addResponse = await request(app)
        .post('/api/cart/items')
        .send({
          accountId: 'test_user',
          productId: 'prod_phone',
          productName: 'iPhone 15',
          quantity: 1,
          price: 999.99,
        })
        .expect(201);

      const itemId = addResponse.body.items[0].id;

      const updateResponse = await request(app)
        .patch(`/api/cart/items/${itemId}`)
        .send({
          accountId: 'test_user',
          quantity: 3,
        })
        .expect(200);

      expect(updateResponse.body.items[0].quantity).toBe(3);
      expect(updateResponse.body.subtotal).toBe(2999.97);
    });

    it('should return 400 when accountId is missing', async () => {
      const response = await request(app)
        .patch('/api/cart/items/item_1')
        .send({
          quantity: 2,
        })
        .expect(400);

      expect(response.body.error.message).toContain('accountId');
    });

    it('should return 400 when quantity is missing', async () => {
      const response = await request(app)
        .patch('/api/cart/items/item_1')
        .send({
          accountId: 'test_user',
        })
        .expect(400);

      expect(response.body.error.message).toContain('quantity');
    });

    it('should return 400 for invalid quantity', async () => {
      const response = await request(app)
        .patch('/api/cart/items/item_1')
        .send({
          accountId: 'test_user',
          quantity: 0,
        })
        .expect(400);

      expect(response.body.error.message).toContain('greater than 0');
    });

    it('should return 404 for non-existent item', async () => {
      const response = await request(app)
        .patch('/api/cart/items/invalid_item')
        .send({
          accountId: 'test_user',
          quantity: 2,
        })
        .expect(404);

      expect(response.body.error.code).toBe('NOT_FOUND');
    });
  });

  describe('DELETE /api/cart/items/:itemId', () => {
    it('should remove item from cart', async () => {
      const addResponse = await request(app)
        .post('/api/cart/items')
        .send({
          accountId: 'test_user',
          productId: 'prod_phone',
          productName: 'iPhone 15',
          quantity: 1,
          price: 999.99,
        })
        .expect(201);

      const itemId = addResponse.body.items[0].id;

      const deleteResponse = await request(app)
        .delete(`/api/cart/items/${itemId}?accountId=test_user`)
        .expect(200);

      expect(deleteResponse.body.items).toHaveLength(0);
    });

    it('should return 400 when accountId is missing', async () => {
      const response = await request(app)
        .delete('/api/cart/items/item_1')
        .expect(400);

      expect(response.body.error.message).toContain('accountId');
    });

    it('should return 404 for non-existent item', async () => {
      const response = await request(app)
        .delete('/api/cart/items/invalid_item?accountId=test_user')
        .expect(404);

      expect(response.body.error.code).toBe('NOT_FOUND');
    });
  });

  describe('DELETE /api/cart', () => {
    it('should clear all items from cart', async () => {
      await request(app)
        .post('/api/cart/items')
        .send({
          accountId: 'test_user',
          productId: 'prod_phone',
          productName: 'iPhone 15',
          quantity: 1,
          price: 999.99,
        })
        .expect(201);

      await request(app)
        .post('/api/cart/items')
        .send({
          accountId: 'test_user',
          productId: 'prod_case',
          productName: 'Phone Case',
          quantity: 2,
          price: 29.99,
        })
        .expect(201);

      await request(app)
        .delete('/api/cart?accountId=test_user')
        .expect(204);

      const response = await request(app)
        .get('/api/cart?accountId=test_user')
        .expect(200);

      expect(response.body.items).toHaveLength(0);
    });

    it('should return 400 when accountId is missing', async () => {
      const response = await request(app)
        .delete('/api/cart')
        .expect(400);

      expect(response.body.error.message).toContain('accountId');
    });

    it('should successfully clear already empty cart', async () => {
      await request(app)
        .delete('/api/cart?accountId=test_user')
        .expect(204);
    });
  });

  describe('Multi-item scenarios', () => {
    it('should handle complete cart workflow', async () => {
      const accountId = 'workflow_user';

      let response = await request(app)
        .get(`/api/cart?accountId=${accountId}`)
        .expect(200);
      expect(response.body.items).toHaveLength(0);

      response = await request(app)
        .post('/api/cart/items')
        .send({
          accountId,
          productId: 'prod_phone',
          productName: 'iPhone 15',
          quantity: 1,
          price: 999.99,
        })
        .expect(201);
      expect(response.body.items).toHaveLength(1);

      response = await request(app)
        .post('/api/cart/items')
        .send({
          accountId,
          productId: 'prod_case',
          productName: 'Phone Case',
          quantity: 2,
          price: 29.99,
        })
        .expect(201);
      expect(response.body.items).toHaveLength(2);

      const item1Id = response.body.items.find((i: any) => i.productId === 'prod_phone').id;
      response = await request(app)
        .patch(`/api/cart/items/${item1Id}`)
        .send({
          accountId,
          quantity: 2,
        })
        .expect(200);
      expect(response.body.items.find((i: any) => i.id === item1Id).quantity).toBe(2);

      const item2Id = response.body.items.find((i: any) => i.productId === 'prod_case').id;
      response = await request(app)
        .delete(`/api/cart/items/${item2Id}?accountId=${accountId}`)
        .expect(200);
      expect(response.body.items).toHaveLength(1);

      await request(app)
        .delete(`/api/cart?accountId=${accountId}`)
        .expect(204);

      response = await request(app)
        .get(`/api/cart?accountId=${accountId}`)
        .expect(200);
      expect(response.body.items).toHaveLength(0);
    });

    it('should maintain separate carts for different accounts', async () => {
      await request(app)
        .post('/api/cart/items')
        .send({
          accountId: 'user_1',
          productId: 'prod_1',
          productName: 'Product 1',
          quantity: 1,
          price: 100,
        })
        .expect(201);

      await request(app)
        .post('/api/cart/items')
        .send({
          accountId: 'user_2',
          productId: 'prod_2',
          productName: 'Product 2',
          quantity: 2,
          price: 200,
        })
        .expect(201);

      let response = await request(app)
        .get('/api/cart?accountId=user_1')
        .expect(200);
      expect(response.body.items).toHaveLength(1);
      expect(response.body.items[0].productName).toBe('Product 1');

      response = await request(app)
        .get('/api/cart?accountId=user_2')
        .expect(200);
      expect(response.body.items).toHaveLength(1);
      expect(response.body.items[0].productName).toBe('Product 2');
    });
  });

  describe('Error response format', () => {
    it('should return consistent error format for validation errors', async () => {
      const response = await request(app)
        .post('/api/cart/items')
        .send({
          accountId: 'test_user',
          productId: 'prod_phone',
        })
        .expect(400);

      expect(response.body).toMatchObject({
        error: {
          code: 'INVALID_INPUT',
          message: expect.any(String),
        },
      });
    });

    it('should return consistent error format for not found errors', async () => {
      const response = await request(app)
        .delete('/api/cart/items/nonexistent?accountId=test_user')
        .expect(404);

      expect(response.body).toMatchObject({
        error: {
          code: 'NOT_FOUND',
          message: expect.any(String),
        },
      });
    });
  });
});

