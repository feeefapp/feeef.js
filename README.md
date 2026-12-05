# feeefjs

`feeefjs` is a TypeScript library for managing feeef e-commerce platforms for self-hosted stores. It provides a wrapper for feeef rest api such like send order..., also have frontend srvices like the `CartService` class for managing cart items, shipping methods, and calculating totals. The library also includes a `NotifiableService` base class for handling listeners that react to changes in the service state.

## Publish to npm

CI publishes tagged versions with npm Trusted Publishing and provenance: see **[PUBLISH.md](./PUBLISH.md)**.

```bash
npm run release        # version bump + v<version> tag; CI publishes
# manual fallback (your own npm login + 2FA):
npm run publish:npm
```

Related CLI package (separate publish): [`@feeef.dev/cli`](https://www.npmjs.com/package/@feeef.dev/cli) in monorepo `cli/`.

## Delivery parcel types

Canonical shipment shapes mirror the API domain in `feeefapps/backend/services/delivery/domain/parcel.ts`. In this package they live under `src/delivery/parcel.ts` and are exported from the main entry (`ParcelCreate`, `ParcelUpdate`, `DeliveryCarrierClient`, …). Keep them in sync when the backend parcel model changes; published npm `feeef` should re-export the same definitions after each release.

## Developer OAuth (third-party apps)

Use `OAuthRepository.buildAuthorizeUrl` (point `baseUrl` at the **accounts** host, e.g. `https://accounts.feeef.org`) and `FeeeF` client `oauth.exchangeAuthorizationCode` / `revokeToken` / `introspectToken` against the **API** base (`.../v1`). Full flow, scopes, and troubleshooting: Feeef backend **`docs/OAUTH2_DEVELOPER.md`** (in the Adonis API repo).

## Realtime (AdonisJS Transmit)

Server-Sent Events use the same **API origin** as the REST client, but **without** the `/v1` or `/api/v1` prefix (e.g. `https://api.feeef.org/__transmit/events`). Use `createFeeefTransmit({ apiBaseUrl, getAccessToken })` so subscribe/unsubscribe POSTs get a proper `Authorization: Bearer …` header. The underlying client is the official [`@adonisjs/transmit-client`](https://www.npmjs.com/package/@adonisjs/transmit-client) (`Transmit`, `Subscription` are re-exported).

---

# CartService & NotifiableService

A TypeScript service for managing shopping carts in e-commerce platforms. It allows developers to manage cart items, handle shipping methods, calculate totals, and notify components of changes in real-time through listeners.

## Features

- **Cart management**: Add, remove, toggle cart items.
- **Shipping management**: Set shipping method and address.
- **Subtotal and total calculation**: Calculate total prices with or without shipping.
- **Product offers**: Support for product-specific offers with quantity constraints.
- **Reactive updates**: Use listeners to react to cart changes, useful in React or other reactive UI frameworks.
- **Customization**: Flexible enough to handle product variants and shipping policies.

## Getting Started

### Installation

To use the `CartService` and `NotifiableService`, you can import them into your project.

```typescript
import { CartService } from './services/cart_service.js'
import { NotifiableService } from './services/notifiable_service.js'
```

### Example Usage in TypeScript

```typescript
// Importing required entities and services
import { ProductEntity } from './entities/product.js'
import { StoreEntity } from './entities/store.js'
import { ShippingType } from './entities/order.js'
import { CartService } from './services/cart_service.js'

// Create a product and store entity
const product = new ProductEntity('1', 'Laptop', 1000)
const store = new StoreEntity('1', 'TechStore')

// Initialize CartService
const cart = new CartService()

// Add a product to the cart
cart.setCurrentItem({ product, quantity: 2 })
cart.addCurrentItemToCart()

// Apply an offer to the cart item
cart.updateCurrentItemOffer({
  code: 'SUMMER2024',
  title: 'Summer Sale',
  price: 899.99,
  minQuantity: 2, // Must buy at least 2
  maxQuantity: 5, // Cannot buy more than 5 with this offer
})

// Shipping fees come from Feeef Cloud. The base cart has no rate table, so
// install a quote on the instance (DZ: state = Cloud state code, city = Cloud city name).
cart.setShippingAddress({ name: null, phone: null, street: null, country: 'dz', state: '16', city: 'Bab Ezzouar', type: ShippingType.home })
const { shippingPrice } = await ff.orders.quoteShipping({
  storeId: store.id,
  items: [{ productId: product.id, quantity: 2 }],
  shippingState: '16',
  shippingCity: 'Bab Ezzouar',
  shippingType: ShippingType.home,
})
cart.getShippingPriceForType = () => shippingPrice

// Calculate totals
console.log('Subtotal:', cart.getSubtotal()) // 1799.98 (2 * 899.99)
console.log('Total with shipping:', cart.getTotal()) // Includes shipping if set

// Example listener to track cart changes
const listener = (updatedCart: CartService) => {
  console.log('Cart updated:', updatedCart)
}
cart.addListener(listener)
cart.notify() // Will trigger listener and log the updated cart

// Remove listener when no longer needed
cart.removeListener(listener)
```

### Example Usage with React

`CartService` integrates well with React using state and effect hooks. Below is an example showing how to update the UI in response to cart changes.

```tsx
import React, { useEffect, useState } from 'react'
import { CartService } from './services/cart_service.js'

const CartComponent = ({ product, store }: { product: ProductEntity; store: StoreEntity }) => {
  // Initialize state with CartService instance
  const [cart, setCart] = useState<CartService>(new CartService())

  useEffect(() => {
    // Define a listener to update component state when the cart changes
    const updateCart = (updatedCart: CartService) => {
      setCart(updatedCart)
      console.log('Cart updated:', updatedCart)
    }

    // Register listener
    cart.addListener(updateCart)

    // Cleanup: Remove listener on component unmount
    return () => {
      cart.removeListener(updateCart)
    }
  }, [cart, product, store])

  return (
    <div>
      <h2>Cart</h2>
      <p>Subtotal: {cart.getSubtotal()}</p>
      <p>Total: {cart.getTotal()}</p>
    </div>
  )
}

export default CartComponent
```

### Listener Pattern in NotifiableService

The `NotifiableService` base class allows registering functions (listeners) that react to changes in the service state. This is especially useful in reactive frameworks like React.

#### Add a Listener

```typescript
const listener = (service: CartService) => {
  console.log('Cart updated:', service)
}

cart.addListener(listener) // Adds listener
cart.notify() // Triggers the listener to print the updated cart
```

#### Remove a Listener

```typescript
cart.removeListener(listener) // Removes the previously added listener
```

## API Reference

### CartService

#### Methods

- **`setCurrentItem(item: CartItem): void`**  
  Sets the currently selected cart item.

- **`addCurrentItemToCart(): void`**  
  Adds the current item to the cart. Ignores if already present.

- **`getSubtotal(withCurrentItem = true): number`**  
  Calculates the subtotal price of the cart items.

- **`getTotal(withCurrentItem = true): number`**  
  Calculates the total price of cart items, including shipping if applicable.

- **`getShippingPriceForType(type: ShippingType): number | null`** / **`getShippingPrice(): number`** / **`getAvailableShippingTypes(): ShippingType[]`**  
  Shipping hooks. The base cart holds no rates (`null` / `0` / `[]`); prices come from Feeef Cloud (`ff.orders.quoteShipping`), installed by overriding these methods on the instance. `getShippingPrice` returns `0` for free-shipping offers and otherwise delegates to `getShippingPriceForType(address.type)`.

- **`addListener(listener: Listener<CartService>): void`**  
  Registers a listener function that is called when the cart changes.

- **`removeListener(listener: Listener<CartService>): void`**  
  Removes a previously registered listener.

- **`updateItemOffer(itemId: string, offer?: ProductOffer): void`**  
  Updates or removes an offer for a specific cart item. The offer can include price overrides and quantity constraints.

- **`updateCurrentItemOffer(offer?: ProductOffer): void`**  
  Updates or removes an offer for the current cart item.

### NotifiableService

#### Methods

- **`addListener(listener: Listener<NotifiableService>): Listener<NotifiableService>`**  
  Adds a listener that is notified on service changes.

- **`removeListener(listener: Listener<NotifiableService>): void`**  
  Removes a listener.

- **`notify(): void`**  
  Notifies all registered listeners.

### ProductOffer Interface

```typescript
interface ProductOffer {
  code: string // Unique identifier for the offer
  title: string // Display title for the offer
  subtitle?: string // Optional subtitle/description
  price?: number // Optional fixed price override
  minQuantity?: number // Minimum quantity required for the offer
  maxQuantity?: number // Maximum quantity allowed for the offer
}
```

## Best Practices

1. **Use Listeners for UI updates**: In reactive frameworks like React, use `addListener` to trigger state updates or side effects based on changes in the `CartService`.

2. **Unsubscribe Listeners**: Always clean up listeners in your components to prevent memory leaks, especially in React's `useEffect`.

3. **Optimize with Cached Subtotals**: The `CartService` uses caching for subtotals to avoid recalculations. Rely on `getSubtotal()` and `getTotal()` for efficient price calculations.

4. **Handle Offer Constraints**: When applying offers with quantity constraints, the cart will automatically adjust quantities to be within the valid range.

5. **Price Overrides**: When using offers with fixed prices, they take precedence over regular product pricing and discounts.

## Contributing

Feel free to fork this repository and contribute improvements, bug fixes, or additional features. Open a pull request for any major changes!

## Developer OAuth (Authorization Code)

Use this flow when a third-party app (created in `apps`) needs user authorization.

### Endpoints

- Authorize: `GET /v1/oauth/authorize`
- Token: `POST /v1/oauth/token`
- Revoke: `POST /v1/oauth/revoke`
- Introspect: `POST /v1/oauth/introspect`

### Step-by-step (Google-like)

1. Build authorize URL:

```ts
import { FeeeF, OAuthRepository } from 'feeef'

const feeef = new FeeeF({
  apiKey: '<your_api_key>',
  baseURL: 'https://api.feeef.org/v1',
})

const authorizeUrl = OAuthRepository.buildAuthorizeUrl({
  baseUrl: 'https://api.feeef.org/v1',
  clientId: '<client_id>',
  redirectUri: 'https://your-app.com/oauth/callback',
  scope: ['*'], // or explicit scopes
  state: crypto.randomUUID(),
})
```

2. Open `authorizeUrl` in browser.
3. If user is not signed in, API may return `401` with:
   - `error: "login_required"`
   - `login_url` (accounts sign-in URL with `next`)
4. Redirect user to `login_url`.
5. After sign-in + authorization, user is redirected to your callback with `code` (and `state`).
6. Exchange `code` for token:

```ts
const tokenResponse = await feeef.oauth.exchangeAuthorizationCode({
  code: '<code_from_callback>',
  redirectUri: 'https://your-app.com/oauth/callback',
  clientId: '<client_id>',
  clientSecret: '<client_secret>',
})

await feeef.oauth.revokeToken(tokenResponse.access_token)

const introspection = await feeef.oauth.introspectToken(tokenResponse.access_token)
console.log(introspection.active)
```

Alternative static helper:

```ts
import { OAuthRepository } from 'feeef'

const authorizeUrl = OAuthRepository.buildAuthorizeUrl({
  baseUrl: 'https://api.feeef.org/v1',
  clientId: '<client_id>',
  redirectUri: 'https://your-app.com/oauth/callback',
})
```

### Important

- `redirect_uri` must exactly match one of the app's registered redirect URIs.
- Keep `client_secret` server-side only.
- Always validate `state` on callback.
- Prefer PKCE (`code_challenge`, `code_verifier`) for public clients.

## Feeef Cloud AI (SDK 0.14.0)

`feeef.ai` uses the authenticated Feeef account and server-owned Cloud workspace.
Use `models()` to discover provider/model route IDs and capabilities, `submit()`
for native durable requests, `submitFile()` for audio/video uploads, `stream()`
for SSE, and `prepareLiveSession()` for an ephemeral transcription ticket.
`generateImage()` validates only settings advertised by the selected model.

```ts
const models = await feeef.ai.models()
const model = models.find(m => m.feeef_image && Date.parse(m.pricing.valid_until) > Date.now())!
// Persist the immutable input and key before sending a paid request.
const job = await feeef.ai.submit({
  endpoint: 'images/generations',
  body: { model: model.id, prompt: 'A clean product photograph' },
  idempotencyKey: 'your-persisted-request-key',
})
const receipt = await feeef.ai.request(job.id)
```

Do not infer settings from model names, swap provider routes on retry, or create
replacement keys after a timeout. Recover via `requests(originalKey)` or replay
the original input/key. `recoverOriginal` on image requests permits expired local
metadata only for recovery; new requests are validated by the server's current
catalog. SDK paid calls make no automatic retries. Streams can return SSE or a
202 JSON job on recovery; inspect the status/content type. Settlement amounts
remain decimal strings (`chargeDzd`, `chargedMicros`). New Cloud AI billing has
no Feeef wallet reserve and permits negative balances after verified usage.
Never put permanent Cloud/provider credentials in a browser or app SDK.

## AI action workflows

Legacy AI actions now run through Feeef Cloud and require a persisted workflow key.
Use `await ff.withAiWorkflow(savedKey, scoped => scoped.actions.generateSimpleCode(options))`.
Keep the original key and input on connection failures or pending outcomes. The server
recovers each paid step and settles verified usage once; the SDK does not retry paid calls.
Native AI operations remain available through `ff.ai` with caller-owned keys.

### Source-first template projects (local foundation integration)

`ff.templateProjects` exposes authorized projects/workspaces, CAS file changes,
backend builds, immutable revision publication, scoped preview and exact activation.
Callers keep the workspace/project/installation versions and file hashes they read;
they never fetch fresh tokens to overwrite stale files. The canonical generated
client is checked by backend `scripts/sync-template-project-adapters.mjs --check`.
No source/debug access follows from an artifact hash. No source/document dual save
exists in this API. Deployment and package publication remain separately gated;
see backend `docs/template-foundation/e.md`.
