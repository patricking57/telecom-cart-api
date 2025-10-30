# SPEC-A: Architecture and Abstractions

## Overview
This document describes the architecture for a thin Experience API that powers a telecom cart. The API sits on top of a non-persistent Salesforce cart context and provides a stable, simplified interface for frontend clients.

## Problem Statement
- Salesforce cart contexts are ephemeral and expire after periods of inactivity
- Direct Salesforce cart APIs are complex and not optimized for frontend consumption
- We need a thin layer that handles context management, retries, and provides a clean REST interface

## Key Architectural Principles

### 1. Stateless Experience Layer
The Experience API itself is stateless. All cart state lives in Salesforce's ephemeral context or is reconstructed on-demand.

### 2. Context Management
Since Salesforce cart contexts expire, we must:
- Track context creation timestamps
- Detect expired contexts (30-minute TTL)
- Automatically recreate contexts when needed
- Replay cart operations to restore state

### 3. Layer Separation

```
Experience API (HTTP Layer) - REST endpoints for frontend
CartService (Business Logic) - Context management, orchestration
SalesforceCartClient (Integration) - Test double simulating SF
```

## Core Abstractions

### CartContext
Represents a Salesforce cart session with expiry tracking.

### CartItem
A product in the cart with telecom-specific attributes like phoneNumber, planType, contractMonths.

### Cart
The aggregate cart state with items, subtotal, tax, total.

### SalesforceCartClient
Test double simulating Salesforce Commerce APIs with context expiry behavior.

Key operations:
- createContext(accountId) - returns contextId
- addItem(contextId, item)
- updateItem(contextId, itemId, quantity)
- removeItem(contextId, itemId)
- getCart(contextId)
- Throws ContextExpiredError after TTL

### CartService
Orchestrates cart operations with automatic context recovery.

Responsibilities:
- Maintain in-memory registry of active contexts
- Detect expired contexts
- Recreate contexts and replay operations when expired
- Provide idempotent cart operations

## Context Expiry & Recovery Strategy

### Detection
- On any operation, if SF returns ContextExpiredError, trigger recovery
- Proactively check context.isExpired() before operations

### Recovery Flow
1. Detect expired context
2. Create new context with createContext(accountId)
3. Replay all items from the old cart state
4. Update context registry with new contextId
5. Retry the original operation

### State Reconstruction
Since there's no database:
- Before expiry recovery, fetch current cart from SF (if possible)
- If fetch fails due to expiry, start with empty cart
- Some data loss on expiry is acceptable (document in README)

## Error Handling

### Client Errors (4xx)
- Invalid product IDs - 400
- Invalid quantities - 400
- Missing required fields - 400

### Server Errors (5xx)
- Salesforce integration failures - 502
- Unexpected errors - 500

### Retry Strategy
- On ContextExpiredError: automatic recovery (once)
- On other errors: fail fast and return error to client

## Testing Strategy

### Unit Tests
- CartService context management logic
- Expiry detection and recovery
- Item operations (add, update, remove)
- Edge cases: concurrent operations, already-expired contexts

### Test Double Behavior
SalesforceCartClient should simulate:
- Successful operations
- Context expiry (configurable TTL, default 30min)
- In-memory cart state per context

## Technology Choices

### HTTP Framework
Use Express.js - minimal, well-known, production-ready.

### In-Memory Storage
Use ES6 Map for:
- Context registry: Map<accountId, CartContext>
- Cart data cache: Map<contextId, Cart>

### Testing
- Jest or Vitest for unit tests
- No integration tests required

## Data Flow Example: Add Item

```
Frontend - POST /cart/items
Experience API validates request
CartService.addItem(accountId, item)
Check if context exists and is valid
If expired: Create new context + replay items
SalesforceCartClient.addItem(contextId, item)
Return updated Cart to frontend
```

## Non-Functional Requirements

### Performance
- Target: < 200ms p95 for cart operations
- Keep in-memory maps small

### Scalability Considerations
- This design is single-instance only
- For multi-instance: need shared cache (Redis) or sticky sessions
- Document this limitation in README

### Security
- No auth/authz implementation required
- Assume accountId is trusted (from upstream API gateway)
- Document auth assumptions in README

## What's Out of Scope
- Authentication/authorization
- Database persistence
- Multi-instance deployment
- Real Salesforce integration
- Checkout/payment flows
- Cart promotions or complex pricing logic

