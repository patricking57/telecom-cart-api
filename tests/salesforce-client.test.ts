
import { SalesforceCartClient } from '../src/salesforce-client';
import { ContextExpiredError, NotFoundError } from '../src/types';

describe('SalesforceCartClient', () => {
  let client: SalesforceCartClient;

  beforeEach(() => {
    jest.useFakeTimers();
    client = new SalesforceCartClient(30);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe('createContext', () => {
    it('should create a new context with unique ID', async () => {
      const contextId1 = await client.createContext('acc_1');
      const contextId2 = await client.createContext('acc_1');

      expect(contextId1).toBeTruthy();
      expect(contextId2).toBeTruthy();
      expect(contextId1).not.toBe(contextId2);
    });

    it('should create context that is initially valid', async () => {
      const contextId = await client.createContext('acc_1');
      expect(client.contextExists(contextId)).toBe(true);
    });
  });

  describe('addItem', () => {
    it('should add an item to the cart', async () => {
      const contextId = await client.createContext('acc_1');
      
      const item = await client.addItem(contextId, {
        productId: 'prod_1',
        productName: 'iPhone 15',
        quantity: 1,
        price: 999.99,
      });

      expect(item).toMatchObject({
        id: expect.any(String),
        productId: 'prod_1',
        productName: 'iPhone 15',
        quantity: 1,
        price: 999.99,
      });
    });

    it('should add item with telecom attributes', async () => {
      const contextId = await client.createContext('acc_1');
      
      const item = await client.addItem(contextId, {
        productId: 'prod_phone',
        productName: 'Smartphone X',
        quantity: 1,
        price: 799.99,
        attributes: {
          phoneNumber: '+1-555-0123',
          planType: 'postpaid',
          contractMonths: 24,
        },
      });

      expect(item.attributes).toMatchObject({
        phoneNumber: '+1-555-0123',
        planType: 'postpaid',
        contractMonths: 24,
      });
    });

    it('should throw ContextExpiredError for expired context', async () => {
      const contextId = await client.createContext('acc_1');
      
      jest.advanceTimersByTime(31 * 60 * 1000);

      await expect(
        client.addItem(contextId, {
          productId: 'prod_1',
          productName: 'Test',
          quantity: 1,
          price: 100,
        })
      ).rejects.toThrow(ContextExpiredError);
    });

    it('should throw NotFoundError for non-existent context', async () => {
      await expect(
        client.addItem('invalid_ctx', {
          productId: 'prod_1',
          productName: 'Test',
          quantity: 1,
          price: 100,
        })
      ).rejects.toThrow(NotFoundError);
    });
  });

  describe('getCart', () => {
    it('should return empty cart for new context', async () => {
      const contextId = await client.createContext('acc_1');
      const cart = await client.getCart(contextId);

      expect(cart).toMatchObject({
        contextId,
        accountId: 'acc_1',
        items: [],
        subtotal: 0,
        tax: 0,
        total: 0,
      });
    });

    it('should return cart with items and calculated totals', async () => {
      const contextId = await client.createContext('acc_1');
      
      await client.addItem(contextId, {
        productId: 'prod_1',
        productName: 'Phone',
        quantity: 2,
        price: 500,
      });

      const cart = await client.getCart(contextId);

      expect(cart.items).toHaveLength(1);
      expect(cart.subtotal).toBe(1000); // 2 * 500
      expect(cart.tax).toBe(70); // 7% of 1000
      expect(cart.total).toBe(1070);
    });

    it('should calculate totals correctly for multiple items', async () => {
      const contextId = await client.createContext('acc_1');
      
      await client.addItem(contextId, {
        productId: 'prod_1',
        productName: 'Phone',
        quantity: 1,
        price: 799.99,
      });

      await client.addItem(contextId, {
        productId: 'prod_2',
        productName: 'Case',
        quantity: 2,
        price: 29.99,
      });

      const cart = await client.getCart(contextId);

      expect(cart.items).toHaveLength(2);
      expect(cart.subtotal).toBe(859.97); // 799.99 + (2 * 29.99)
      expect(cart.tax).toBe(60.20); // 7% of 859.97
      expect(cart.total).toBe(920.17);
    });
  });

  describe('updateItem', () => {
    it('should update item quantity', async () => {
      const contextId = await client.createContext('acc_1');
      
      const item = await client.addItem(contextId, {
        productId: 'prod_1',
        productName: 'Phone',
        quantity: 1,
        price: 500,
      });

      await client.updateItem(contextId, item.id, 3);
      
      const cart = await client.getCart(contextId);
      expect(cart.items[0].quantity).toBe(3);
      expect(cart.subtotal).toBe(1500); // 3 * 500
    });

    it('should throw NotFoundError for non-existent item', async () => {
      const contextId = await client.createContext('acc_1');

      await expect(
        client.updateItem(contextId, 'invalid_item', 2)
      ).rejects.toThrow(NotFoundError);
    });
  });

  describe('removeItem', () => {
    it('should remove item from cart', async () => {
      const contextId = await client.createContext('acc_1');
      
      const item = await client.addItem(contextId, {
        productId: 'prod_1',
        productName: 'Phone',
        quantity: 1,
        price: 500,
      });

      await client.removeItem(contextId, item.id);
      
      const cart = await client.getCart(contextId);
      expect(cart.items).toHaveLength(0);
    });

    it('should throw NotFoundError for non-existent item', async () => {
      const contextId = await client.createContext('acc_1');

      await expect(
        client.removeItem(contextId, 'invalid_item')
      ).rejects.toThrow(NotFoundError);
    });
  });

  describe('clearCart', () => {
    it('should remove all items from cart', async () => {
      const contextId = await client.createContext('acc_1');
      
      await client.addItem(contextId, {
        productId: 'prod_1',
        productName: 'Phone',
        quantity: 1,
        price: 500,
      });

      await client.addItem(contextId, {
        productId: 'prod_2',
        productName: 'Case',
        quantity: 2,
        price: 30,
      });

      await client.clearCart(contextId);
      
      const cart = await client.getCart(contextId);
      expect(cart.items).toHaveLength(0);
      expect(cart.total).toBe(0);
    });
  });

  describe('context expiry', () => {
    it('should expire context after TTL', async () => {
      const contextId = await client.createContext('acc_1');
      
      const cart1 = await client.getCart(contextId);
      expect(cart1).toBeTruthy();

      jest.advanceTimersByTime(31 * 60 * 1000);

      await expect(
        client.getCart(contextId)
      ).rejects.toThrow(ContextExpiredError);
    });

    it('should not expire context before TTL', async () => {
      const contextId = await client.createContext('acc_1');
      
      jest.advanceTimersByTime(29 * 60 * 1000);

      const cart = await client.getCart(contextId);
      expect(cart).toBeTruthy();
    });

    it('should manually expire context with expireContext method', async () => {
      const contextId = await client.createContext('acc_1');
      
      client.expireContext(contextId);

      await expect(
        client.getCart(contextId)
      ).rejects.toThrow(ContextExpiredError);
    });
  });
});

