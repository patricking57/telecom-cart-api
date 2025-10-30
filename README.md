# Telecom Cart Experience API

A thin Experience API that powers a telecom cart on top of a non-persistent Salesforce cart context. This API provides a stable, simplified REST interface for frontend clients while handling the complexity of ephemeral Salesforce cart contexts.

## Overview

This project implements a stateless Experience Layer that sits between frontend clients and Salesforce Commerce APIs. It automatically manages context lifecycle, handles context expiry, and provides transparent recovery.

### Key Features

- **Automatic Context Management**: Handles Salesforce context creation and expiry transparently
- **Context Recovery**: Automatically recreates expired contexts and attempts to replay cart state
- **Clean REST API**: Simple, frontend-friendly endpoints for cart operations
- **Telecom-Specific**: Supports telecom attributes like phone numbers, plan types, and contract terms
- **In-Memory Storage**: Fast, stateless design using ES6 Maps (no database required)
- **Comprehensive Testing**: Full test coverage with Jest

## Architecture

```
┌─────────────────┐
│  Frontend App   │
└────────┬────────┘
         │ REST API
         ▼
┌─────────────────┐
│ Experience API  │  ← Express HTTP layer
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  CartService    │  ← Business logic & context management
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ SalesforceClient│  ← Test double (simulates Salesforce)
└─────────────────┘
```

### Layer Responsibilities

1. **Experience API (`api.ts`)**: HTTP routes, request validation, error handling
2. **CartService (`cart-service.ts`)**: Context lifecycle, expiry detection, recovery orchestration
3. **SalesforceCartClient (`salesforce-client.ts`)**: Test double simulating Salesforce Commerce APIs

## Prerequisites

- Node.js 20+
- npm or yarn

## Installation

```bash
# Clone the repository
git clone <repository-url>
cd telecom-cart-api

# Install dependencies
npm install
```

## Usage

### Development

Start the server in development mode with auto-reload:

```bash
npm run dev
```

The server will start on `http://localhost:3000`.

### Production

Build and run the production version:

```bash
# Build TypeScript to JavaScript
npm run build

# Start the server
npm start
```

### Testing

Run the test suite:

```bash
# Run all tests
npm test

# Run tests in watch mode
npm run test:watch
```

### Environment Variables

- `PORT`: Server port (default: 3000)
- `CONTEXT_TTL_MINUTES`: Context time-to-live in minutes (default: 30)

Example:

```bash
PORT=8080 CONTEXT_TTL_MINUTES=60 npm start
```

## API Documentation

### Base URL

```
http://localhost:3000/api
```

### Endpoints

#### 1. Get Cart

Retrieve the current cart for an account.

```bash
GET /api/cart?accountId={accountId}

# Example
curl "http://localhost:3000/api/cart?accountId=test_user"
```

**Response (200 OK):**

```json
{
  "contextId": "ctx_1",
  "accountId": "test_user",
  "items": [],
  "subtotal": 0,
  "tax": 0,
  "total": 0
}
```

#### 2. Add Item to Cart

Add a new item to the cart.

```bash
POST /api/cart/items
Content-Type: application/json

{
  "accountId": "test_user",
  "productId": "prod_iphone15",
  "productName": "iPhone 15",
  "quantity": 1,
  "price": 999.99,
  "attributes": {
    "phoneNumber": "+1-555-0123",
    "planType": "postpaid",
    "contractMonths": 24
  }
}

# Example
curl -X POST http://localhost:3000/api/cart/items \
  -H "Content-Type: application/json" \
  -d '{
    "accountId": "test_user",
    "productId": "prod_iphone15",
    "productName": "iPhone 15",
    "quantity": 1,
    "price": 999.99,
    "attributes": {
      "phoneNumber": "+1-555-0123",
      "planType": "postpaid",
      "contractMonths": 24
    }
  }'
```

**Response (201 Created):** Returns updated cart

#### 3. Update Item Quantity

Update the quantity of an existing cart item.

```bash
PATCH /api/cart/items/:itemId
Content-Type: application/json

{
  "accountId": "test_user",
  "quantity": 2
}

# Example
curl -X PATCH http://localhost:3000/api/cart/items/item_1 \
  -H "Content-Type: application/json" \
  -d '{
    "accountId": "test_user",
    "quantity": 2
  }'
```

**Response (200 OK):** Returns updated cart

#### 4. Remove Item from Cart

Remove an item from the cart.

```bash
DELETE /api/cart/items/:itemId?accountId={accountId}

# Example
curl -X DELETE "http://localhost:3000/api/cart/items/item_1?accountId=test_user"
```

**Response (200 OK):** Returns updated cart

#### 5. Clear Cart

Remove all items from the cart.

```bash
DELETE /api/cart?accountId={accountId}

# Example
curl -X DELETE "http://localhost:3000/api/cart?accountId=test_user"
```

**Response (204 No Content)**

### Error Responses

All errors follow this format:

```json
{
  "error": {
    "code": "INVALID_INPUT",
    "message": "quantity must be greater than 0",
    "details": {}
  }
}
```

**Error Codes:**
- `INVALID_INPUT` (400): Validation error
- `NOT_FOUND` (404): Resource not found
- `INTERNAL_ERROR` (500): Server error
- `INTEGRATION_ERROR` (502): Salesforce integration error

## Design Decisions

### 1. Stateless Design

The Experience API itself is stateless. All cart state lives in the simulated Salesforce context or is recreated on demand. This makes the API easy to scale horizontally (with caveats - see Limitations).

### 2. Context Lifecycle Management

Salesforce cart contexts expire after 30 minutes of inactivity. The CartService:
- Tracks context creation timestamps
- Proactively checks for expiry before operations
- Automatically recreates contexts when needed
- Attempts to replay cart items after recovery

### 3. In-Memory Storage

Uses ES6 `Map` for storing context metadata. This is fast and sufficient for:
- Context registry (maps accountId → CartContext)
- Actual cart data lives in SalesforceCartClient's in-memory store

### 4. Error Handling Strategy

- **Validation errors (4xx)**: Return immediately with descriptive messages
- **Context expired**: Automatic recovery with one retry
- **Other errors**: Fail fast and propagate to client

### 5. Test Double Implementation

`SalesforceCartClient` simulates realistic Salesforce behavior:
- Context creation and expiry (configurable TTL)
- In-memory cart state per context
- Proper error types (ContextExpiredError, NotFoundError)
- Cleanup of expired contexts

### 6. Technology Choices

- **Express.js**: Minimal, well-known HTTP framework
- **TypeScript**: Type safety and better developer experience
- **Jest**: Comprehensive testing with fake timers for expiry simulation
- **Supertest**: Clean API testing without starting actual server

## Tradeoffs

### Data Loss on Expiry

When a context expires, the CartService attempts to fetch and replay the old cart state. However:
- If the context has already been cleaned up by Salesforce, items are lost
- This is acceptable per the design requirements
- Production systems would need persistent storage to prevent this

### Single-Instance Limitation

The in-memory context registry is per-instance. In a multi-instance deployment:
- Different instances don't share context information
- Options to fix: Redis/Memcached for shared state, or sticky sessions
- Documented limitation for this implementation

### No Authentication/Authorization

`accountId` is passed directly in requests. Production systems would:
- Extract accountId from authenticated session tokens
- Implement proper auth middleware
- Add rate limiting and abuse prevention

### No Optimistic Locking

Concurrent updates follow last-write-wins semantics. Production systems might need:
- Optimistic concurrency control with ETags
- Version numbers on cart updates
- Conflict detection and resolution

## Known Limitations

1. **Single-Instance Only**: In-memory state not shared across instances
2. **No Persistence**: Cart data lost on server restart
3. **No Authentication**: accountId is trusted from request
4. **Data Loss Possible**: Items may be lost if context expires between operations
5. **No Real Salesforce Integration**: Uses test double only
6. **No Checkout Flow**: Cart operations only, no payment processing
7. **Basic Validation**: Production would need stricter business rules
8. **No Idempotency Keys**: POST operations not idempotent

## Production Considerations

To make this production-ready, consider:

1. **Persistence Layer**
   - Add Redis or database for cart state
   - Persist context metadata across restarts
   - Implement proper backup/recovery

2. **Multi-Instance Support**
   - Shared session store (Redis)
   - Or sticky sessions with load balancer
   - Distributed context registry

3. **Authentication & Authorization**
   - JWT validation middleware
   - Role-based access control
   - API key management

4. **Observability**
   - Structured logging (winston, pino)
   - Metrics (Prometheus)
   - Distributed tracing (OpenTelemetry)
   - Health checks and readiness probes

5. **Reliability**
   - Circuit breakers for Salesforce calls
   - Retry policies with exponential backoff
   - Rate limiting per account
   - Request timeout management

6. **Security**
   - Input sanitization
   - CORS configuration
   - HTTPS/TLS
   - Security headers (helmet)

7. **Performance**
   - Caching strategies
   - Connection pooling
   - Response compression
   - CDN for static assets

## Project Structure

```
telecom-cart-api/
├── src/
│   ├── types.ts              # TypeScript interfaces and custom errors
│   ├── salesforce-client.ts  # Test double for Salesforce APIs
│   ├── cart-service.ts       # Business logic and context management
│   ├── api.ts                # Express routes and validation
│   └── index.ts              # Server entry point
├── tests/
│   ├── salesforce-client.test.ts  # Unit tests for Salesforce client
│   ├── cart-service.test.ts       # Unit tests for CartService
│   └── api.test.ts                # Integration tests for API endpoints
├── SPEC-A-architecture.md    # Architecture specification
├── SPEC-B-api.md             # API contract specification
├── PROMPTS.md                # Development prompts log
├── jest.config.js            # Jest configuration
├── tsconfig.json             # TypeScript configuration
├── package.json              # Dependencies and scripts
└── README.md                 # This file
```

## Testing

### Test Coverage

The test suite includes:

1. **SalesforceCartClient Tests**
   - Context creation and expiry
   - CRUD operations on cart items
   - Error scenarios (expired context, not found)
   - Tax calculation
   - Multi-item totals

2. **CartService Tests**
   - Context lifecycle management
   - Automatic expiry detection
   - Context recovery and state replay
   - Multi-account isolation
   - Edge cases (expired during operation)

3. **API Integration Tests**
   - All endpoint behaviors
   - Input validation
   - Error response formats
   - Complete cart workflows
   - Multi-account scenarios

### Running Specific Tests

```bash
# Run a specific test file
npm test salesforce-client.test.ts

# Run tests matching a pattern
npm test -- --testNamePattern="context expiry"

# Run with coverage
npm test -- --coverage
```

### Test Coverage Thresholds

Configured in `jest.config.js`:
- Branches: 70%
- Functions: 70%
- Lines: 70%
- Statements: 70%

## Contributing

This is a demonstration project. For production use, please review and address the limitations and production considerations listed above.

## License

MIT

## Support

For questions or issues, please open an issue in the repository.

---

**Note**: This implementation uses a test double instead of real Salesforce integration. For production deployment, replace `SalesforceCartClient` with actual Salesforce Commerce API integration.

