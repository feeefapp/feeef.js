import { ShippingType } from '../../core/entities/order.js'
import { type ProductEntity, type ProductOffer } from '../../core/entities/product.js'
import {
  clampQuantityToOfferLimits,
  finiteOfferNumber,
  isProductOfferRequired,
  resolveForcedProductOffer,
  resolveInitialProductOffer,
} from '../../core/entities/product_offer_policy.js'
import { type StoreEntity } from '../../core/entities/store.js'
import { NotifiableService } from './service.js'

/**
 * Represents an item in the cart.
 */
export interface CartItem {
  product: ProductEntity
  offer?: ProductOffer
  quantity: number
  variantPath?: string
  addons?: Record<string, number>
}

/**
 * Interface for a shipping address.
 *
 * Shipping types (order `ShippingType`): `home` delivers to the address,
 * `pickup` is a carrier stopdesk / relay office, `store` is a merchant branch.
 * For DZ, `state` is the Feeef Cloud state code (e.g. `"16"`) and `city` the
 * Cloud city name key — never positional indexes.
 */
export interface CartShippingAddress {
  name: string | null
  phone: string | null
  city: string | null
  state: string | null
  street: string | null
  country: 'dz' | string
  type: ShippingType
}

/**
 * Manages the shopping cart and its operations.
 */
export class CartService extends NotifiableService {
  private items: CartItem[] = [] // Array to support multiple items with same product but different variants
  private store: StoreEntity | null = null
  private shippingAddress: CartShippingAddress = {
    name: null,
    phone: null,
    city: null,
    state: null,
    street: null,
    country: 'dz',
    type: ShippingType.pickup,
  }
  private cachedSubtotal: number | null = null // Cache for subtotal to avoid redundant calculations
  private currentItem: CartItem | null = null

  /**
   * Monotonic counter bumped in {@link CartService.notify} for React
   * `useSyncExternalStore` — lets storefront UI subscribe to cart changes
   * without re-rendering unrelated provider subtrees.
   */
  private _reactSnapshotVersion = 0

  /**
   * @override
   */
  notify(): void {
    this._reactSnapshotVersion++
    super.notify()
  }

  /**
   * Snapshot for React `useSyncExternalStore` (increments on every cart mutation).
   */
  getReactSnapshot(): number {
    return this._reactSnapshotVersion
  }

  /**
   * Generates a unique key for a cart item based on product ID, variant path, offer code, and addons
   * @param item - The cart item to generate a key for
   * @returns A unique string key
   */
  private getItemKey(item: CartItem): string {
    const addonKeys = item.addons ? Object.keys(item.addons).sort().join('|') : ''
    return `${item.product.id}:${item.variantPath || ''}:${item.offer?.code || ''}:${addonKeys}`
  }

  /**
   * Finds an item in the cart that matches the given item's key
   * @param item - The item to find
   * @returns The matching cart item or undefined
   */
  private findItem(item: CartItem): CartItem | undefined {
    const targetKey = this.getItemKey(item)
    return this.items.find((cartItem) => this.getItemKey(cartItem) === targetKey)
  }

  /**
   * Finds the index of an item in the cart that matches the given item's key
   * @param item - The item to find
   * @returns The index of the matching cart item or -1 if not found
   */
  private findItemIndex(item: CartItem): number {
    const targetKey = this.getItemKey(item)
    return this.items.findIndex((cartItem) => this.getItemKey(cartItem) === targetKey)
  }

  /**
   * Sets the current item to be managed in the cart.
   * Applies product [defaultOfferCode] when the item has no offer yet, and
   * re-applies a forced offer when [forceOffer] locks selection.
   * @param item - The item to be set as current.
   */
  setCurrentItem(item: CartItem, notify = true): void {
    this.currentItem = this.applyProductOfferPolicy(item)

    const existingItemIndex = this.findItemIndex(this.currentItem)
    if (existingItemIndex !== -1) {
      this.items[existingItemIndex] = this.currentItem
    }
    this.cachedSubtotal = null
    if (notify) {
      this.notify()
    }
  }

  /**
   * Hydrates / locks offer from product policy without mutating unrelated fields.
   * - Default: preselect when item has no offer
   * - Forced+default: always keep the forced offer
   */
  private applyProductOfferPolicy(item: CartItem): CartItem {
    const forced = resolveForcedProductOffer(item.product)
    if (forced) {
      const quantity = clampQuantityToOfferLimits(forced, item.quantity)
      return { ...item, offer: forced, quantity }
    }
    if (!item.offer) {
      const initial = resolveInitialProductOffer(item.product)
      if (initial) {
        const quantity = clampQuantityToOfferLimits(initial, item.quantity)
        return { ...item, offer: initial, quantity }
      }
    }
    return item
  }

  /**
   * Update item by unique key (product ID + variant + offer + addons).
   * @param item - The item to identify the cart item to update.
   * @param updates - Partial item data to update.
   */
  updateItem(item: CartItem, updates: Partial<CartItem>, notify = true): void {
    const index = this.findItemIndex(item)

    if (index !== -1) {
      const currentItem = this.items[index]
      const newItem = { ...currentItem, ...updates }

      // Clamp quantity if there's an offer with constraints
      if (newItem.offer) {
        newItem.quantity = clampQuantityToOfferLimits(newItem.offer, newItem.quantity)
      }

      this.items[index] = newItem
      this.cachedSubtotal = null
      if (notify) {
        this.notify()
      }
    }
  }

  /**
   * Update current item.
   * @param updates - a partial item to update.
   */
  updateCurrentItem(updates: Partial<CartItem>, notify = true): void {
    if (!this.currentItem) return

    this.currentItem = { ...this.currentItem, ...updates }
    if (this.currentItem.offer) {
      this.currentItem.quantity = clampQuantityToOfferLimits(
        this.currentItem.offer,
        this.currentItem.quantity
      )
    }

    const existingItemIndex = this.findItemIndex(this.currentItem)
    if (existingItemIndex !== -1) {
      this.items[existingItemIndex] = this.currentItem
    }

    this.cachedSubtotal = null
    if (notify) {
      this.notify()
    }
  }

  /**
   * Update shipping address.
   * @param address - a partial address to update.
   */
  updateShippingAddress(address: Partial<CartShippingAddress>, notify = true): void {
    this.shippingAddress = { ...this.shippingAddress, ...address }
    this.cachedSubtotal = null
    if (notify) {
      this.notify()
    }
  }

  /**
   * Retrieves the current item in the cart.
   * @returns The current cart item or null if not set.
   */
  getCurrentItem(): CartItem | null {
    return this.currentItem
  }

  /**
   * Checks if the current item is already in the cart.
   * @returns True if the current item is in the cart, false otherwise.
   */
  isCurrentItemInCart(): boolean {
    return this.currentItem ? this.findItem(this.currentItem) !== undefined : false
  }

  /**
   * Adds the current item to the cart if it's not already present.
   */
  addCurrentItemToCart(): void {
    if (!this.currentItem || this.isCurrentItemInCart()) return
    this.add(this.currentItem)
    this.cachedSubtotal = null
  }

  /**
   * Removes the current item from the cart if present.
   */
  removeCurrentItemFromCart(): void {
    if (this.currentItem) {
      this.remove(this.currentItem)
    }
  }

  /**
   * Toggles the current item's presence in the cart (add/remove).
   */
  toggleCurrentItemInCart(): void {
    this.isCurrentItemInCart() ? this.removeCurrentItemFromCart() : this.addCurrentItemToCart()
  }

  /**
   * Adds an item to the cart. If the item is already present, increments its quantity.
   * @param item - The cart item to add.
   */
  add(item: CartItem): void {
    const existingItem = this.findItem(item)

    if (existingItem) {
      existingItem.quantity += item.quantity
    } else {
      this.items.push({ ...item })
    }

    this.cachedSubtotal = null // Reset subtotal cache
    this.notifyIfChanged()
  }

  /**
   * Checks if an item exists in the cart by matching product ID and variant path.
   * @param productId - The product ID to check for.
   * @param variantPath - The variant path to check for.
   * @returns True if the item exists in the cart, false otherwise.
   */
  has(productId: string, variantPath?: string): boolean {
    return this.items.some((item) => {
      if (item.product.id !== productId) return false
      if (variantPath !== undefined && item.variantPath !== variantPath) return false
      return true
    })
  }

  /**
   * Checks if an item exists in the cart by matching the item's unique key.
   * @param item - The item to check for.
   * @returns True if the item exists in the cart, false otherwise.
   */
  hasItem(item: CartItem): boolean {
    return this.findItem(item) !== undefined
  }

  /**
   * Checks if any item with the given product ID exists in the cart.
   * @param productId - The product ID to check for.
   * @returns True if any item with the product ID exists, false otherwise.
   */
  hasProduct(productId: string): boolean {
    return this.items.some((item) => item.product.id === productId)
  }

  /**
   * Removes an item from the cart by matching the item's unique key.
   * @param item - The item to remove.
   */
  remove(item: CartItem): void {
    const index = this.findItemIndex(item)
    if (index !== -1) {
      this.items.splice(index, 1)
      this.cachedSubtotal = null
      this.notifyIfChanged()
    }
  }

  /**
   * Removes all items with the given product ID from the cart.
   * @param productId - The product ID to remove.
   */
  removeByProductId(productId: string, variantPath?: string): void {
    const initialLength = this.items.length
    this.items = this.items.filter((item) => {
      if (item.product.id !== productId) return true
      if (variantPath !== undefined && item.variantPath !== variantPath) return true
      return false
    })

    if (this.items.length !== initialLength) {
      this.cachedSubtotal = null
      this.notifyIfChanged()
    }
  }

  /**
   * Clears all items from the cart.
   */
  clear(notify = true): void {
    if (this.items.length > 0) {
      this.items = []
      this.cachedSubtotal = null
      if (notify) {
        this.notify()
      }
    }
  }

  /**
   * Retrieves the subtotal of the cart.
   * @param withCurrentItem - Whether to include the current item in the subtotal.
   * @returns The subtotal amount.
   */
  getSubtotal(withCurrentItem = true): number {
    if (this.cachedSubtotal === null) {
      this.cachedSubtotal = this.items.reduce((sum, item) => {
        return sum + this.getItemTotal(item)
      }, 0)
    }

    if (withCurrentItem && this.currentItem && !this.hasItem(this.currentItem)) {
      return this.cachedSubtotal + this.getItemTotal(this.currentItem)
    }

    return this.cachedSubtotal
  }

  /**
   * Calculates the total price for a cart item.
   * @param item - The cart item.
   * @returns The total price for the item.
   */
  getItemTotal(item: CartItem): number {
    const { product, variantPath, quantity, offer, addons } = item
    let price = product.price
    let discount = product.discount ?? 0

    // Handle variant pricing if a variant path exists
    if (variantPath) {
      const parts = variantPath.split('/')
      let currentVariant = product.variant

      for (const part of parts) {
        if (!currentVariant) break
        const option = currentVariant.options.find((o) => o.name === part)
        if (!option) break
        price = option.price ?? price
        discount = option.discount ?? discount
        currentVariant = option.child
      }
    }

    // Apply offer if present (ignore nullish / non-finite price from API)
    if (offer) {
      const offerPrice = finiteOfferNumber(offer.price)
      if (offerPrice !== undefined) {
        price = offerPrice
        discount = 0 // Reset discount since we're using a fixed price
      }
    }

    // Calculate base product price with quantity
    const safeQty = finiteOfferNumber(quantity) ?? 0
    let total = (price - discount) * safeQty

    // Add pricing for addons if present
    if (addons && product.addons) {
      for (const [addonId, addonQuantity] of Object.entries(addons)) {
        // Find the addon in the product's addons array
        const addon = product.addons.find((a) => a.title === addonId)
        if (addon && addon.price) {
          // Add the addon price * quantity to the total
          total += addon.price * addonQuantity
        }
      }
    }

    return total
  }

  /**
   * Validates if an offer can be applied to the given quantity
   * @param offer - The offer to validate
   * @param quantity - The quantity to check
   * @returns boolean indicating if the offer is valid for the quantity
   */
  isOfferValidForQuantity(offer: ProductOffer, quantity: number): boolean {
    const minQ = finiteOfferNumber(offer.minQuantity)
    const maxQ = finiteOfferNumber(offer.maxQuantity)
    if (minQ !== undefined && minQ > 0 && quantity < minQ) return false
    if (maxQ !== undefined && maxQ > 0 && quantity > maxQ) return false
    return true
  }

  /**
   * Updates the offer for a specific cart item
   * @param item - The item to update
   * @param offer - The offer to apply, or undefined to remove the offer
   */
  updateItemOffer(item: CartItem, offer?: ProductOffer): void {
    const existingItem = this.findItem(item)
    if (!existingItem) return

    const next = this.resolveOfferUpdate(existingItem.product, existingItem.offer, offer)
    if (next === 'blocked') return

    const updatedItem = { ...existingItem, offer: next }
    if (next) {
      updatedItem.quantity = clampQuantityToOfferLimits(next, existingItem.quantity)
    }

    this.updateItem(item, updatedItem)
    this.cachedSubtotal = null
    this.notifyIfChanged()
  }

  /**
   * Updates the offer for the current item
   * @param offer - The offer to apply, or undefined to remove the offer
   */
  updateCurrentItemOffer(offer?: ProductOffer): void {
    if (!this.currentItem) return

    const next = this.resolveOfferUpdate(this.currentItem.product, this.currentItem.offer, offer)
    if (next === 'blocked') return

    const updatedItem = { ...this.currentItem, offer: next }
    if (next) {
      updatedItem.quantity = clampQuantityToOfferLimits(next, this.currentItem.quantity)
    }

    this.updateCurrentItem(updatedItem, true)
    this.cachedSubtotal = null
    this.notify()
  }

  /**
   * Enforces product offer policy for a requested offer change.
   * Returns `'blocked'` when the change is not allowed.
   */
  private resolveOfferUpdate(
    product: ProductEntity,
    _current: ProductOffer | undefined,
    offer: ProductOffer | undefined
  ): ProductOffer | undefined | 'blocked' {
    const forced = resolveForcedProductOffer(product)
    if (forced) {
      // Locked to default: only that offer is allowed
      if (!offer || offer.code !== forced.code) return 'blocked'
      return forced
    }
    // forceOffer without a locked default: require some offer (block clear only)
    if (!offer && isProductOfferRequired(product)) return 'blocked'
    return offer
  }

  /**
   * Sets the store entity.
   * @param store - The store entity.
   * @param notify - Whether to notify listeners.
   */
  setStore(store: StoreEntity | null, notify = true): void {
    this.store = store
    if (notify) {
      this.notify()
    }
  }

  /**
   * The store set with {@link CartService.setStore} (e.g. for a Cloud quote
   * controller resolving the store's `shippingFeeId`).
   */
  getStore(): StoreEntity | null {
    return this.store
  }

  /**
   * Sets the shipping address for the cart.
   * @param address - The shipping address.
   */
  setShippingAddress(address: CartShippingAddress, notify = true): void {
    if (
      this.shippingAddress.city !== address.city ||
      this.shippingAddress.state !== address.state ||
      this.shippingAddress.type !== address.type
    ) {
      this.shippingAddress = address
      if (notify) {
        this.notify()
      }
    }
  }

  /**
   * Retrieves the current shipping address.
   * @returns The shipping address.
   */
  getShippingAddress(): CartShippingAddress {
    return this.shippingAddress
  }

  /**
   * Shipping types offered for the current address.
   *
   * Shipping prices come only from Feeef Cloud (`ff.orders.quoteShipping` /
   * `ff.orders.calculate`); the cart holds no rate table, so this base
   * implementation returns `[]`. Callers that quote Cloud fees override it on
   * the instance (or a subclass) to expose the types they priced.
   */
  getAvailableShippingTypes(): ShippingType[] {
    return []
  }

  /**
   * Shipping fee for the current address and type, or `0` when none is known.
   *
   * Free-shipping offers return `0`. Otherwise this delegates to
   * {@link CartService.getShippingPriceForType} for the address type, so an
   * override of either method (e.g. a Cloud quote controller) feeds totals.
   */
  getShippingPrice(): number {
    const allItems = [...this.items]
    if (this.currentItem && !this.hasItem(this.currentItem)) {
      allItems.push(this.currentItem)
    }
    for (const item of allItems) {
      if (item.offer?.freeShipping) return 0
    }
    if (!this.shippingAddress.state) return 0
    return this.getShippingPriceForType(this.shippingAddress.type) ?? 0
  }

  /**
   * Shipping fee for one type at the current address, or `null` when unknown.
   *
   * Base implementation returns `null`: prices come from Feeef Cloud quotes
   * (`ff.orders.quoteShipping`), which callers install by overriding this
   * method and {@link CartService.getShippingPrice} on the cart instance.
   * @param _type - The shipping type to price.
   */
  getShippingPriceForType(_type: ShippingType): number | null {
    return null
  }

  /**
   * Calculates the total cost of the cart including shipping.
   * @param withCurrentItem - Whether to include the current item in the total.
   * @returns The total cost.
   */
  getTotal(withCurrentItem = true): number {
    const subTotal = this.getSubtotal(withCurrentItem)
    const shippingPrice = this.getShippingPrice() ?? 0
    const selectedOffer = this.currentItem?.offer
    if (selectedOffer && selectedOffer.freeShipping) {
      return subTotal // If the current item has free shipping, return subtotal only
    }
    return subTotal + shippingPrice
  }

  /**
   * Retrieves all items in the cart.
   * @returns An array of cart items.
   */
  getAll(): CartItem[] {
    return [...this.items] // Return a copy to prevent external modification
  }

  /**
   * Checks if the cart is empty.
   * @returns True if the cart is empty, otherwise false.
   */
  isEmpty(): boolean {
    return this.items.length === 0
  }

  /**
   * Notifies listeners if the cart state has meaningfully changed.
   */
  private notifyIfChanged(): void {
    // This method could be enhanced to track and notify only meaningful changes
    this.notify()
  }
}
