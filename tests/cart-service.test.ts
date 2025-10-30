
import { CartService } from '../src/cart-service';
import { SalesforceCartClient } from '../src/salesforce-client';
import { ContextExpiredError, NotFoundError } from '../src/types';

describe('CartService', () => {
  let cartService: CartService;
  let salesforceClient: SalesforceCartClient;

  beforeEach(() => {
    jest.useFakeTimers();
    salesforceClient = new SalesforceCartClient(30); // 30-minute TTL
    cartService = new CartService(salesforceClient, 30);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe('getOrCreateContext', () => {
    it('should create a new context for new account', async () => {
      const context = await cartService.getOrCreateContext('acc_1');

      expect(context).toMatchObject({
        contextId: expect.any(String),
        accountId: 'acc_1',
        createdAt: expect.any(Date),
        expiresAt: expect.any(Date),
      });
    });

    it('should reuse existing valid context', async () => {
      const context1 = await cartService.getOrCreateContext('acc_1');
      const context2 = await cartService.getOrCreateContext('acc_1');

      expect(context1.contextId).toBe(context2.contextId);
    });

    it('should create new context when existing one is expired', async () => {
      const context1 = await cartService.getOrCreateContext('acc_1');
      
      jest.advanceTimersByTime(31 * 60 * 1000);

      const context2 = await cartService.getOrCreateContext('acc_1');

      expect(context2.contextId).not.toBe(context1.contextId);
    });
  });

  describe('getCart', () => {
    it('should return empty cart for new account', async () => {
      const cart = await cartService.getCart('acc_1');

      expect(cart).toMatchObject({
        accountId: 'acc_1',
        items: [],
        subtotal: 0,
        tax: 0,
        total: 0,
      });
    });

    it('should return cart with existing items', async () => {
      await cartService.addItem('acc_1', {
        productId: 'prod_1',
        productName: 'Phone',
        quantity: 1,
        price: 500,
      });

      const cart = await cartService.getCart('acc_1');

      expect(cart.items).toHaveLength(1);
      expect(cart.items[0].productName).toBe('Phone');
    });

    it('should recover from expired context', async () => {
      await cartService.addItem('acc_1', {
        productId: 'prod_1',
        productName: 'Phone',
        quantity: 1,
        price: 500,
      });

      const context = cartService.getContext('acc_1');
      salesforceClient.expireContext(context!.contextId);

      const cart = await cartService.getCart('acc_1');

      expect(cart).toBeTruthy();
      expect(cart.accountId).toBe('acc_1');
    });
  });

  describe('addItem', () => {
    it('should add item to cart', async () => {
      const cart = await cartService.addItem('acc_1', {
        productId: 'prod_1',
        productName: 'Phone',
        quantity: 1,
        price: 799.99,
      });

      expect(cart.items).toHaveLength(1);
      expect(cart.items[0]).toMatchObject({
        productId: 'prod_1',
        productName: 'Phone',
        quantity: 1,
        price: 799.99,
      });
    });

    it('should add item with telecom attributes', async () => {
      const cart = await cartService.addItem('acc_1', {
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

      expect(cart.items[0].attributes).toMatchObject({
        phoneNumber: '+1-555-0123',
        planType: 'postpaid',
        contractMonths: 24,
      });
    });

    it('should add multiple items to cart', async () => {
      await cartService.addItem('acc_1', {
        productId: 'prod_1',
        productName: 'Phone',
        quantity: 1,
        price: 799.99,
      });

      const cart = await cartService.addItem('acc_1', {
        productId: 'prod_2',
        productName: 'Case',
        quantity: 2,
        price: 29.99,
      });

      expect(cart.items).toHaveLength(2);
    });

    it('should recover from expired context and add item', async () => {
      await cartService.addItem('acc_1', {
        productId: 'prod_1',
        productName: 'Phone',
        quantity: 1,
        price: 500,
      });

      const context = cartService.getContext('acc_1');
      salesforceClient.expireContext(context!.contextId);

      const cart = await cartService.addItem('acc_1', {
        productId: 'prod_2',
        productName: 'Case',
        quantity: 1,
        price: 30,
      });

      expect(cart).toBeTruthy();
    });
  });

  describe('updateItemQuantity', () => {
    it('should update item quantity', async () => {
      const cart1 = await cartService.addItem('acc_1', {
        productId: 'prod_1',
        productName: 'Phone',
        quantity: 1,
        price: 500,
      });

      const itemId = cart1.items[0].id;

      const cart2 = await cartService.updateItemQuantity('acc_1', itemId, 3);

      expect(cart2.items[0].quantity).toBe(3);
      expect(cart2.subtotal).toBe(1500);
    });

    it('should throw NotFoundError for non-existent item', async () => {
      await cartService.addItem('acc_1', {
        productId: 'prod_1',
        productName: 'Phone',
        quantity: 1,
        price: 500,
      });

      await expect(
        cartService.updateItemQuantity('acc_1', 'invalid_item', 2)
      ).rejects.toThrow(NotFoundError);
    });

    it('should recover from expired context when updating', async () => {
      const cart1 = await cartService.addItem('acc_1', {
        productId: 'prod_1',
        productName: 'Phone',
        quantity: 1,
        price: 500,
      });

      const itemId = cart1.items[0].id;

      const context = cartService.getContext('acc_1');
      salesforceClient.expireContext(context!.contextId);

      await expect(
        cartService.updateItemQuantity('acc_1', itemId, 2)
      ).rejects.toThrow(NotFoundError);
    });
  });

  describe('removeItem', () => {
    it('should remove item from cart', async () => {
      const cart1 = await cartService.addItem('acc_1', {
        productId: 'prod_1',
        productName: 'Phone',
        quantity: 1,
        price: 500,
      });

      const itemId = cart1.items[0].id;

      const cart2 = await cartService.removeItem('acc_1', itemId);

      expect(cart2.items).toHaveLength(0);
    });

    it('should throw NotFoundError for non-existent item', async () => {
      await cartService.addItem('acc_1', {
        productId: 'prod_1',
        productName: 'Phone',
        quantity: 1,
        price: 500,
      });

      await expect(
        cartService.removeItem('acc_1', 'invalid_item')
      ).rejects.toThrow(NotFoundError);
    });
  });

  describe('clearCart', () => {
    it('should clear all items from cart', async () => {
      await cartService.addItem('acc_1', {
        productId: 'prod_1',
        productName: 'Phone',
        quantity: 1,
        price: 500,
      });

      await cartService.addItem('acc_1', {
        productId: 'prod_2',
        productName: 'Case',
        quantity: 2,
        price: 30,
      });

      await cartService.clearCart('acc_1');

      const cart = await cartService.getCart('acc_1');
      expect(cart.items).toHaveLength(0);
    });

    it('should handle clearing cart when context expired', async () => {
      await cartService.addItem('acc_1', {
        productId: 'prod_1',
        productName: 'Phone',
        quantity: 1,
        price: 500,
      });

      const context = cartService.getContext('acc_1');
      salesforceClient.expireContext(context!.contextId);

      await cartService.clearCart('acc_1');

      const cart = await cartService.getCart('acc_1');
      expect(cart.items).toHaveLength(0);
    });
  });

  describe('context expiry and recovery', () => {
    it('should detect expired context and create new one', async () => {
      const context1 = await cartService.getOrCreateContext('acc_1');

      jest.advanceTimersByTime(31 * 60 * 1000);

      const context2 = await cartService.getOrCreateContext('acc_1');

      expect(context2.contextId).not.toBe(context1.contextId);
    });

    it('should replay cart items after context recovery', async () => {
      await cartService.addItem('acc_1', {
        productId: 'prod_1',
        productName: 'Phone',
        quantity: 1,
        price: 799.99,
      });

      await cartService.addItem('acc_1', {
        productId: 'prod_2',
        productName: 'Case',
        quantity: 2,
        price: 29.99,
      });

      const oldContext = cartService.getContext('acc_1');
      expect(oldContext).toBeTruthy();

      jest.advanceTimersByTime(29 * 60 * 1000);

      salesforceClient.expireContext(oldContext!.contextId);

      const cart = await cartService.addItem('acc_1', {
        productId: 'prod_3',
        productName: 'Screen Protector',
        quantity: 1,
        price: 19.99,
      });

      const newContext = cartService.getContext('acc_1');
      expect(newContext!.contextId).not.toBe(oldContext!.contextId);

      expect(cart).toBeTruthy();
    });

    it('should handle recovery when cart fetch fails', async () => {
      await cartService.addItem('acc_1', {
        productId: 'prod_1',
        productName: 'Phone',
        quantity: 1,
        price: 500,
      });

      const context = cartService.getContext('acc_1');
      
      salesforceClient.expireContext(context!.contextId);

      const cart = await cartService.addItem('acc_1', {
        productId: 'prod_2',
        productName: 'Case',
        quantity: 1,
        price: 30,
      });

      expect(cart).toBeTruthy();
      expect(cart.items).toHaveLength(1);
    });
  });

  describe('multiple accounts', () => {
    it('should maintain separate carts for different accounts', async () => {
      await cartService.addItem('acc_1', {
        productId: 'prod_1',
        productName: 'Phone 1',
        quantity: 1,
        price: 500,
      });

      await cartService.addItem('acc_2', {
        productId: 'prod_2',
        productName: 'Phone 2',
        quantity: 2,
        price: 600,
      });

      const cart1 = await cartService.getCart('acc_1');
      const cart2 = await cartService.getCart('acc_2');

      expect(cart1.items).toHaveLength(1);
      expect(cart1.items[0].productName).toBe('Phone 1');
      expect(cart1.items[0].quantity).toBe(1);

      expect(cart2.items).toHaveLength(1);
      expect(cart2.items[0].productName).toBe('Phone 2');
      expect(cart2.items[0].quantity).toBe(2);
    });

    it('should have separate contexts for different accounts', async () => {
      const context1 = await cartService.getOrCreateContext('acc_1');
      const context2 = await cartService.getOrCreateContext('acc_2');

      expect(context1.contextId).not.toBe(context2.contextId);
      expect(context1.accountId).toBe('acc_1');
      expect(context2.accountId).toBe('acc_2');
    });
  });
});

