import express, { Request, Response, NextFunction } from 'express';
import { CartService } from './cart-service';
import { CartItemInput, ErrorResponse, NotFoundError, ValidationError } from './types';

export function createApiRouter(cartService: CartService): express.Router {
  const router = express.Router();

  router.use(express.json());

  router.get('/cart', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const accountId = req.query.accountId as string;
      
      if (!accountId) {
        throw new ValidationError('accountId is required');
      }

      validateAccountId(accountId);

      const cart = await cartService.getCart(accountId);
      res.json(cart);
    } catch (error) {
      next(error);
    }
  });

  router.post('/cart/items', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { accountId, productId, productName, quantity, price, attributes } = req.body;

      if (!accountId) {
        throw new ValidationError('accountId is required');
      }
      if (!productId) {
        throw new ValidationError('productId is required');
      }
      if (!productName) {
        throw new ValidationError('productName is required');
      }
      if (quantity === undefined || quantity === null) {
        throw new ValidationError('quantity is required');
      }
      if (price === undefined || price === null) {
        throw new ValidationError('price is required');
      }

      validateAccountId(accountId);
      validateProductId(productId);
      validateProductName(productName);
      validateQuantity(quantity);
      validatePrice(price);

      if (attributes?.planType && !['prepaid', 'postpaid'].includes(attributes.planType)) {
        throw new ValidationError('planType must be either "prepaid" or "postpaid"');
      }

      const item: CartItemInput = {
        productId,
        productName,
        quantity,
        price,
        attributes,
      };

      const cart = await cartService.addItem(accountId, item);
      res.status(201).json(cart);
    } catch (error) {
      next(error);
    }
  });

  router.patch('/cart/items/:itemId', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { itemId } = req.params;
      const { accountId, quantity } = req.body;

      if (!accountId) {
        throw new ValidationError('accountId is required');
      }
      if (quantity === undefined || quantity === null) {
        throw new ValidationError('quantity is required');
      }

      validateAccountId(accountId);
      validateQuantity(quantity);

      const cart = await cartService.updateItemQuantity(accountId, itemId, quantity);
      res.json(cart);
    } catch (error) {
      next(error);
    }
  });

  router.delete('/cart/items/:itemId', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { itemId } = req.params;
      const accountId = req.query.accountId as string;

      if (!accountId) {
        throw new ValidationError('accountId is required');
      }

      validateAccountId(accountId);

      const cart = await cartService.removeItem(accountId, itemId);
      res.json(cart);
    } catch (error) {
      next(error);
    }
  });

  router.delete('/cart', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const accountId = req.query.accountId as string;

      if (!accountId) {
        throw new ValidationError('accountId is required');
      }

      validateAccountId(accountId);

      await cartService.clearCart(accountId);
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  });

  router.use((error: Error, req: Request, res: Response, next: NextFunction) => {
    console.error('API Error:', error);

    if (error instanceof ValidationError) {
      const response: ErrorResponse = {
        error: {
          code: 'INVALID_INPUT',
          message: error.message,
        },
      };
      res.status(400).json(response);
      return;
    }

    if (error instanceof NotFoundError) {
      const response: ErrorResponse = {
        error: {
          code: 'NOT_FOUND',
          message: error.message,
        },
      };
      res.status(404).json(response);
      return;
    }

    const response: ErrorResponse = {
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An unexpected error occurred',
      },
    };
    res.status(500).json(response);
  });

  return router;
}

function validateAccountId(accountId: string): void {
  if (typeof accountId !== 'string' || accountId.trim().length === 0) {
    throw new ValidationError('accountId must be a non-empty string');
  }
  if (accountId.length > 255) {
    throw new ValidationError('accountId must be less than 255 characters');
  }
  if (!/^[a-zA-Z0-9_-]+$/.test(accountId)) {
    throw new ValidationError('accountId must contain only alphanumeric characters, underscores, and hyphens');
  }
}

function validateProductId(productId: string): void {
  if (typeof productId !== 'string' || productId.trim().length === 0) {
    throw new ValidationError('productId must be a non-empty string');
  }
  if (productId.length > 255) {
    throw new ValidationError('productId must be less than 255 characters');
  }
}

function validateProductName(productName: string): void {
  if (typeof productName !== 'string' || productName.trim().length === 0) {
    throw new ValidationError('productName must be a non-empty string');
  }
  if (productName.length > 255) {
    throw new ValidationError('productName must be less than 255 characters');
  }
}

function validateQuantity(quantity: number): void {
  if (typeof quantity !== 'number' || !Number.isInteger(quantity)) {
    throw new ValidationError('quantity must be an integer');
  }
  if (quantity <= 0) {
    throw new ValidationError('quantity must be greater than 0');
  }
  if (quantity > 999) {
    throw new ValidationError('quantity must be less than 1000');
  }
}

function validatePrice(price: number): void {
  if (typeof price !== 'number' || isNaN(price)) {
    throw new ValidationError('price must be a number');
  }
  if (price < 0) {
    throw new ValidationError('price must be non-negative');
  }
}

