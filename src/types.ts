
export interface CartItemAttributes {
  phoneNumber?: string;
  planType?: 'prepaid' | 'postpaid';
  contractMonths?: number;
}

export interface CartItem {
  id: string;
  productId: string;
  productName: string;
  quantity: number;
  price: number;
  attributes?: CartItemAttributes;
}

export interface CartItemInput {
  productId: string;
  productName: string;
  quantity: number;
  price: number;
  attributes?: CartItemAttributes;
}

export interface Cart {
  contextId: string;
  accountId: string;
  items: CartItem[];
  subtotal: number;
  tax: number;
  total: number;
}

export interface CartContext {
  contextId: string;
  accountId: string;
  createdAt: Date;
  expiresAt: Date;
}

export interface ErrorResponse {
  error: {
    code: string;
    message: string;
    details?: Record<string, any>;
  };
}

export class ContextExpiredError extends Error {
  constructor(contextId: string) {
    super(`Context ${contextId} has expired`);
    this.name = 'ContextExpiredError';
  }
}

export class NotFoundError extends Error {
  constructor(resource: string) {
    super(`${resource} not found`);
    this.name = 'NotFoundError';
  }
}

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}

