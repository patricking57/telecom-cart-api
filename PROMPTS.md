# PROMPTS.md

This document contains the prompts used to drive the implementation of the telecom cart Experience API using Claude Code.

---

## Prompt 1: Initial Implementation (Full Specs Included)

### What I Sent to Claude Code:

```
I need you to implement a thin Experience API for a telecom cart system. I have two specification documents that define the architecture and API contracts. Please read them carefully and implement the complete solution.

Here is SPEC-A (Architecture):

[Full contents of SPEC-A-architecture.md pasted here]

Here is SPEC-B (API Contracts):

[Full contents of SPEC-B-api.md pasted here]

Implementation requirements:
- Use TypeScript on Node 20+
- Use Express for the HTTP framework
- Create a SalesforceCartClient test double that simulates context expiry (30-minute TTL)
- All state should be in-memory using ES6 Map
- Implement the CartService with automatic context recovery on expiry
- Include unit tests for critical paths (context expiry recovery, add/update/remove items)
- Use Jest or Vitest for testing
- Create a clean project structure under src/ and tests/

Please implement:
1. src/types.ts - All TypeScript interfaces
2. src/salesforce-client.ts - SalesforceCartClient test double
3. src/cart-service.ts - CartService with context management
4. src/api.ts - Express API routes
5. src/index.ts - Server entry point
6. tests/ - Unit tests for CartService and key logic
7. package.json with all dependencies
8. tsconfig.json

Start with the core types and work your way up. Make sure the test double realistically simulates context expiry.
```

### What I Accepted:
- Initial project structure and TypeScript configuration
- Core types and interfaces in src/types.ts
- SalesforceCartClient implementation with in-memory state and expiry logic

### What I Modified:
- None initially - accepted Claude's implementation as-is

---

## Prompt 2: Test Coverage for Expiry Recovery

### What I Sent:

```
The core implementation looks good! Now please add comprehensive unit tests for the context expiry and recovery logic. Specifically test:

1. CartService detects an expired context
2. CartService automatically creates a new context
3. CartService replays existing cart items into the new context
4. The original operation succeeds after recovery
5. Edge case: attempting recovery on an already-empty cart

Use Jest's fake timers to simulate time passage for the 30-minute TTL.
```

### What I Accepted:
- Test file structure
- Use of jest.useFakeTimers() for time manipulation
- Test cases covering expiry scenarios

### What I Modified:
- Added an additional test case for concurrent requests during expiry
- Adjusted one assertion that was too strict

---

## Prompt 3: API Validation and Error Handling

### What I Sent:

```
Please add input validation to the Express routes:

1. Validate accountId is present and non-empty
2. Validate quantity is a positive integer
3. Validate required fields (productId, productName, price) in POST /cart/items
4. Validate productId and productName are reasonable lengths (max 255 chars)
5. Return proper 400 errors with descriptive messages per SPEC-B

Also ensure all errors follow the error response format from SPEC-B.
```

### What I Accepted:
- Validation middleware approach
- Error formatting helper function
- Descriptive error messages

### What I Modified:
- Changed validation to use a shared validation utility instead of inline checks

---

## Prompt 4: Add Missing Tests for API Layer

### What I Sent:

```
Can you add tests for the API endpoints themselves? Test:

1. GET /api/cart returns empty cart for new account
2. POST /api/cart/items successfully adds item
3. POST /api/cart/items returns 400 for invalid input
4. PATCH /api/cart/items/:itemId updates quantity
5. DELETE /api/cart/items/:itemId removes item
6. DELETE /api/cart clears all items

Use supertest to test the Express app without starting the server.
```

### What I Accepted:
- All API tests
- Supertest setup and configuration

### What I Modified:
- None - tests worked as expected

---

## Prompt 5: Documentation and Polish

### What I Sent:

```
Please create a comprehensive README.md that includes:

1. Project overview
2. Setup instructions (install, build, test, run)
3. Architecture decisions and tradeoffs
4. Known limitations (single-instance, no auth, data loss on expiry)
5. Example API usage with curl commands

Also add any missing npm scripts to package.json for common tasks.
```

### What I Accepted:
- README content and structure
- Added npm scripts (test, test:watch, dev, build, start)

### What I Modified:
- Expanded the "Design Decisions" section with more detail
- Added a "Production Considerations" section

---

## Summary of Interaction

Total prompts sent: 5

The implementation went smoothly because:
1. **Detailed specs upfront** - SPEC-A and SPEC-B provided clear contracts
2. **Clear technology choices** - Specified Express, TypeScript, Jest
3. **Incremental requests** - Built core logic first, then tests, then polish
4. **Concrete test scenarios** - Spelled out exactly what to test

Minor modifications were mostly about style and adding extra context in documentation. The core implementation matched the specs without major revisions.

---

## Recommended Workflow for Using These Specs

1. **Start with full context**: Paste both SPEC-A and SPEC-B in the first prompt
2. **Request core implementation first**: Types, services, test doubles
3. **Add tests incrementally**: Don't ask for everything at once
4. **Validate as you go**: Run tests after each major addition
5. **Polish at the end**: Documentation and refinements last

The specs are designed to be:
- **Self-contained**: Claude Code should understand them without Q&A
- **Prescriptive**: Clear technology choices reduce decision fatigue
- **Testable**: Explicit test scenarios make validation easy

