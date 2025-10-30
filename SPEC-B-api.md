# SPEC-B: API Endpoint Contracts

## Overview
This document defines the REST API endpoints for the telecom cart Experience API. All endpoints operate on behalf of an account identified by `accountId` in the request.

## Base URL
```
http://localhost:3000/api
```

## Common Headers
```
Content-Type: application/json
```

## Authentication
For this implementation, `accountId` is passed as a query parameter or in request body. In production, this would come from an authenticated session token.

---

## Endpoints

### 1. Get Cart
Retrieve the current cart for an account.

**Request:**
```
GET /api/cart?accountId={accountId}
```

**Query Parameters:**
- `accountId` (required): The account identifier

**Success Response (200 OK):**
```json
{
  "contextId": "ctx_abc123",
  "accountId": "acc_456",
  "items": [
    {
      "id": "item_1",
      "productId": "prod_smartphone_x",
      "productName": "Smartphone X",
      "quantity": 1,
      "price": 799.99,
      "attributes": {
        "phoneNumber": "+1-555-0123",
        "planType": "postpaid",
        "contractMonths": 24
      }
    }
  ],
  "subtotal": 799.99,
  "tax": 56.00,
  "total": 855.99
}
```

**Error Responses:**
- `400 Bad Request`: Missing accountId
- `500 Internal Server Error`: Unexpected error

---

### 2. Add Item to Cart
Add a new item to the cart.

**Request:**
```
POST /api/cart/items
```

**Request Body:**
```json
{
  "accountId": "acc_456",
  "productId": "prod_smartphone_x",
  "productName": "Smartphone X",
  "quantity": 1,
  "price": 799.99,
  "attributes": {
    "phoneNumber": "+1-555-0123",
    "planType": "postpaid",
    "contractMonths": 24
  }
}
```

**Field Descriptions:**
- `accountId` (required): Account identifier
- `productId` (required): Product SKU or identifier
- `productName` (required): Human-readable product name
- `quantity` (required): Must be > 0
- `price` (required): Unit price
- `attributes` (optional): Telecom-specific attributes
  - `phoneNumber`: Associated phone number
  - `planType`: "prepaid" or "postpaid"
  - `contractMonths`: Contract duration

**Success Response (201 Created):**
Returns the updated cart (same structure as GET /api/cart)

**Error Responses:**
- `400 Bad Request`: Invalid input (missing fields, quantity <= 0, etc.)
- `500 Internal Server Error`: Unexpected error

---

### 3. Update Item Quantity
Update the quantity of an existing cart item.

**Request:**
```
PATCH /api/cart/items/:itemId
```

**Path Parameters:**
- `itemId` (required): The cart item identifier

**Request Body:**
```json
{
  "accountId": "acc_456",
  "quantity": 2
}
```

**Field Descriptions:**
- `accountId` (required): Account identifier
- `quantity` (required): New quantity (must be > 0)

**Success Response (200 OK):**
Returns the updated cart (same structure as GET /api/cart)

**Error Responses:**
- `400 Bad Request`: Invalid quantity or missing accountId
- `404 Not Found`: Item not found in cart
- `500 Internal Server Error`: Unexpected error

---

### 4. Remove Item from Cart
Remove an item from the cart.

**Request:**
```
DELETE /api/cart/items/:itemId?accountId={accountId}
```

**Path Parameters:**
- `itemId` (required): The cart item identifier

**Query Parameters:**
- `accountId` (required): Account identifier

**Success Response (200 OK):**
Returns the updated cart (same structure as GET /api/cart)

**Error Responses:**
- `400 Bad Request`: Missing accountId
- `404 Not Found`: Item not found in cart
- `500 Internal Server Error`: Unexpected error

---

### 5. Clear Cart
Remove all items from the cart.

**Request:**
```
DELETE /api/cart?accountId={accountId}
```

**Query Parameters:**
- `accountId` (required): Account identifier

**Success Response (204 No Content):**
Empty response body.

**Error Responses:**
- `400 Bad Request`: Missing accountId
- `500 Internal Server Error`: Unexpected error

---

## Error Response Format

All error responses follow this structure:

```json
{
  "error": {
    "code": "INVALID_INPUT",
    "message": "Quantity must be greater than 0",
    "details": {}
  }
}
```

**Error Codes:**
- `INVALID_INPUT`: Validation error (400)
- `NOT_FOUND`: Resource not found (404)
- `INTERNAL_ERROR`: Unexpected server error (500)
- `INTEGRATION_ERROR`: Salesforce integration error (502)

---

## Implementation Notes

### Context Management
- The API automatically handles Salesforce context expiry
- Clients do not need to manage or know about contextId
- Context recreation is transparent to the client

### Idempotency
- GET, DELETE operations are naturally idempotent
- POST /api/cart/items is NOT idempotent (adds new item each time)
- For production, consider adding idempotency keys

### Concurrency
- This implementation is single-instance with in-memory state
- No distributed locking or optimistic concurrency control
- Last-write-wins for concurrent updates

### Validation Rules
- `quantity`: Must be positive integer
- `price`: Must be non-negative number
- `productId`, `productName`: Required strings, max 255 chars
- `accountId`: Required string, alphanumeric + underscore
- `phoneNumber`: If provided, basic format validation
- `planType`: If provided, must be "prepaid" or "postpaid"

---

## Example Usage Flows

### Flow 1: New Cart
```
1. GET /api/cart?accountId=acc_123
   Response: Empty cart

2. POST /api/cart/items
   Body: { accountId: "acc_123", productId: "prod_phone", ... }
   Response: Cart with 1 item

3. GET /api/cart?accountId=acc_123
   Response: Cart with 1 item
```

### Flow 2: Update Quantity
```
1. GET /api/cart?accountId=acc_123
   Response: Cart with item_1

2. PATCH /api/cart/items/item_1
   Body: { accountId: "acc_123", quantity: 3 }
   Response: Updated cart

3. GET /api/cart?accountId=acc_123
   Response: Cart with item_1 quantity=3
```

### Flow 3: Context Expiry (Transparent to Client)
```
1. GET /api/cart?accountId=acc_123
   (Context expires internally after 30min)

2. POST /api/cart/items
   Body: { accountId: "acc_123", ... }
   Backend: Detects expiry, recreates context, replays items
   Response: 201 Created with updated cart
   (Client sees no difference)
```

---

## Testing Considerations

### Unit Test Coverage
- Validate request schemas
- Handle missing required fields
- Handle invalid data types
- Test error response formats
- Test successful responses match schema

### Manual Test Scenarios
```bash
# Get empty cart
curl "http://localhost:3000/api/cart?accountId=test_user"

# Add item
curl -X POST http://localhost:3000/api/cart/items \
  -H "Content-Type: application/json" \
  -d '{
    "accountId": "test_user",
    "productId": "phone_123",
    "productName": "iPhone 15",
    "quantity": 1,
    "price": 999.99,
    "attributes": {
      "phoneNumber": "+1-555-1234",
      "planType": "postpaid"
    }
  }'

# Update quantity
curl -X PATCH http://localhost:3000/api/cart/items/item_1 \
  -H "Content-Type: application/json" \
  -d '{
    "accountId": "test_user",
    "quantity": 2
  }'

# Remove item
curl -X DELETE "http://localhost:3000/api/cart/items/item_1?accountId=test_user"

# Clear cart
curl -X DELETE "http://localhost:3000/api/cart?accountId=test_user"
```

