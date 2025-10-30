
import { Cart, CartItem, CartItemInput, ContextExpiredError, NotFoundError } from './types';

interface ContextState {
  contextId: string;
  accountId: string;
  createdAt: Date;
  expiresAt: Date;
  items: Map<string, CartItem>;
}

export class SalesforceCartClient {
  private contexts: Map<string, ContextState> = new Map();
  private contextIdCounter = 0;
  private itemIdCounter = 0;
  private readonly TTL_MS: number;

  constructor(ttlMinutes: number = 30) {
    this.TTL_MS = ttlMinutes * 60 * 1000;
  }

  async createContext(accountId: string): Promise<string> {
    const contextId = `ctx_${++this.contextIdCounter}`;
    const now = new Date();
    const expiresAt = new Date(now.getTime() + this.TTL_MS);

    this.contexts.set(contextId, {
      contextId,
      accountId,
      createdAt: now,
      expiresAt,
      items: new Map(),
    });

    return contextId;
  }

  async addItem(contextId: string, item: CartItemInput): Promise<CartItem> {
    const context = this.getValidContext(contextId);
    
    const cartItem: CartItem = {
      id: `item_${++this.itemIdCounter}`,
      ...item,
    };

    context.items.set(cartItem.id, cartItem);
    return cartItem;
  }

  async updateItem(contextId: string, itemId: string, quantity: number): Promise<void> {
    const context = this.getValidContext(contextId);
    
    const item = context.items.get(itemId);
    if (!item) {
      throw new NotFoundError(`Item ${itemId}`);
    }

    item.quantity = quantity;
  }

  async removeItem(contextId: string, itemId: string): Promise<void> {
    const context = this.getValidContext(contextId);
    
    const deleted = context.items.delete(itemId);
    if (!deleted) {
      throw new NotFoundError(`Item ${itemId}`);
    }
  }

  async getCart(contextId: string): Promise<Cart> {
    const context = this.getValidContext(contextId);
    
    const items = Array.from(context.items.values());
    const subtotal = items.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    const tax = subtotal * 0.07;
    const total = subtotal + tax;

    return {
      contextId,
      accountId: context.accountId,
      items,
      subtotal: Math.round(subtotal * 100) / 100,
      tax: Math.round(tax * 100) / 100,
      total: Math.round(total * 100) / 100,
    };
  }

  async clearCart(contextId: string): Promise<void> {
    const context = this.getValidContext(contextId);
    context.items.clear();
  }

  private getValidContext(contextId: string): ContextState {
    const context = this.contexts.get(contextId);
    
    if (!context) {
      throw new NotFoundError(`Context ${contextId}`);
    }

    if (new Date() > context.expiresAt) {
      this.contexts.delete(contextId);
      throw new ContextExpiredError(contextId);
    }

    return context;
  }

  contextExists(contextId: string): boolean {
    return this.contexts.has(contextId);
  }

  getContextExpiry(contextId: string): Date | undefined {
    return this.contexts.get(contextId)?.expiresAt;
  }

  expireContext(contextId: string): void {
    const context = this.contexts.get(contextId);
    if (context) {
      context.expiresAt = new Date(0);
    }
  }
}

