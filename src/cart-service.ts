import { SalesforceCartClient } from './salesforce-client';
import { Cart, CartContext, CartItemInput, ContextExpiredError } from './types';

export class CartService {
  private contexts: Map<string, CartContext> = new Map();
  private readonly TTL_MS: number;

  constructor(
    private readonly salesforceClient: SalesforceCartClient,
    ttlMinutes: number = 30
  ) {
    this.TTL_MS = ttlMinutes * 60 * 1000;
  }

  async getOrCreateContext(accountId: string): Promise<CartContext> {
    const existing = this.contexts.get(accountId);

    if (existing && !this.isContextExpired(existing)) {
      return existing;
    }

    return await this.createNewContext(accountId);
  }

  async getCart(accountId: string): Promise<Cart> {
    const context = await this.getOrCreateContext(accountId);

    try {
      return await this.salesforceClient.getCart(context.contextId);
    } catch (error) {
      if (error instanceof ContextExpiredError) {
        const newContext = await this.recoverContext(accountId, context);
        return await this.salesforceClient.getCart(newContext.contextId);
      }
      throw error;
    }
  }

  async addItem(accountId: string, item: CartItemInput): Promise<Cart> {
    const context = await this.getOrCreateContext(accountId);

    try {
      await this.salesforceClient.addItem(context.contextId, item);
      return await this.salesforceClient.getCart(context.contextId);
    } catch (error) {
      if (error instanceof ContextExpiredError) {
        const newContext = await this.recoverContext(accountId, context);
        await this.salesforceClient.addItem(newContext.contextId, item);
        return await this.salesforceClient.getCart(newContext.contextId);
      }
      throw error;
    }
  }

  async updateItemQuantity(accountId: string, itemId: string, quantity: number): Promise<Cart> {
    const context = await this.getOrCreateContext(accountId);

    try {
      await this.salesforceClient.updateItem(context.contextId, itemId, quantity);
      return await this.salesforceClient.getCart(context.contextId);
    } catch (error) {
      if (error instanceof ContextExpiredError) {
        const newContext = await this.recoverContext(accountId, context);
        await this.salesforceClient.updateItem(newContext.contextId, itemId, quantity);
        return await this.salesforceClient.getCart(newContext.contextId);
      }
      throw error;
    }
  }

  async removeItem(accountId: string, itemId: string): Promise<Cart> {
    const context = await this.getOrCreateContext(accountId);

    try {
      await this.salesforceClient.removeItem(context.contextId, itemId);
      return await this.salesforceClient.getCart(context.contextId);
    } catch (error) {
      if (error instanceof ContextExpiredError) {
        const newContext = await this.recoverContext(accountId, context);
        await this.salesforceClient.removeItem(newContext.contextId, itemId);
        return await this.salesforceClient.getCart(newContext.contextId);
      }
      throw error;
    }
  }

  async clearCart(accountId: string): Promise<void> {
    const context = await this.getOrCreateContext(accountId);

    try {
      await this.salesforceClient.clearCart(context.contextId);
    } catch (error) {
      if (error instanceof ContextExpiredError) {
        await this.createNewContext(accountId);
        return;
      }
      throw error;
    }
  }

  private async createNewContext(accountId: string): Promise<CartContext> {
    const contextId = await this.salesforceClient.createContext(accountId);
    const now = new Date();

    const context: CartContext = {
      contextId,
      accountId,
      createdAt: now,
      expiresAt: new Date(now.getTime() + this.TTL_MS),
    };

    this.contexts.set(accountId, context);
    return context;
  }

  private async recoverContext(accountId: string, oldContext: CartContext): Promise<CartContext> {
    let oldCart: Cart | null = null;
    try {
      oldCart = await this.salesforceClient.getCart(oldContext.contextId);
    } catch (error) {
      oldCart = null;
    }

    const newContext = await this.createNewContext(accountId);

    if (oldCart && oldCart.items.length > 0) {
      for (const item of oldCart.items) {
        try {
          await this.salesforceClient.addItem(newContext.contextId, {
            productId: item.productId,
            productName: item.productName,
            quantity: item.quantity,
            price: item.price,
            attributes: item.attributes,
          });
        } catch (error) {
          console.error(`Failed to replay item ${item.id} during context recovery:`, error);
        }
      }
    }

    return newContext;
  }

  private isContextExpired(context: CartContext): boolean {
    return new Date() > context.expiresAt;
  }

  getContext(accountId: string): CartContext | undefined {
    return this.contexts.get(accountId);
  }
}

