import { test } from '@japa/runner'
import { type ProductEntity, ProductStatus, ProductType } from '../../src/core/entities/product.js'
import { ShippingType } from '../../src/core/entities/order.js'
import { type CartItem, CartService } from '../../src/feeef/services/cart.js'

test.group('CartService', () => {
  test('add new item to cart', (ctx) => {
    const { assert } = ctx as any
    const cart = new CartService()
    const product: ProductEntity = {
      id: 'p1',
      photoUrl: null,
      slug: 'product-1',
      name: 'Test Product',
      price: 100,
      stock: 50,
      sold: 10,
      views: 100,
      likes: 20,
      dislikes: 2,
      status: ProductStatus.published,
      type: ProductType.physical,
      metadata: {},
      media: [],
      storeId: 's1',
      category: { name: 'Category 1', description: 'Category 1', photoUrl: null },
      createdAt: new Date(),
      updatedAt: new Date(),
      decoration: null,
      title: null,
      description: null,
      body: null,
      sku: null,
      cost: null,
      discount: null,
      variant: null,
      verifiedAt: null,
      blockedAt: null,
    }

    cart.add({ product, quantity: 2 })
    assert.equal(cart.getAll().length, 1)
    assert.equal(cart.getAll()[0].quantity, 2)
    assert.equal(cart.getAll()[0].product.id, 'p1')
  })

  test('increase quantity of existing item', (ctx) => {
    const { assert } = ctx as any
    const cart = new CartService()
    const product: ProductEntity = {
      id: 'p1',
      photoUrl: null,
      slug: 'product-1',
      name: 'Test Product',
      price: 100,
      stock: 50,
      sold: 10,
      views: 100,
      likes: 20,
      dislikes: 2,
      status: ProductStatus.published,
      type: ProductType.physical,
      metadata: {},
      media: [],
      storeId: 's1',
      category: { name: 'Category 1', description: 'Category 1', photoUrl: null },
      createdAt: new Date(),
      updatedAt: new Date(),
      decoration: null,
      title: null,
      description: null,
      body: null,
      sku: null,
      cost: null,
      discount: null,
      variant: null,
      verifiedAt: null,
      blockedAt: null,
    }

    cart.add({ product, quantity: 2 })
    cart.add({ product, quantity: 3 })

    assert.equal(cart.getAll().length, 1)
    assert.equal(cart.getAll()[0].quantity, 5)
  })

  test('remove item from cart', (ctx) => {
    const { assert } = ctx as any
    const cart = new CartService()
    const product: ProductEntity = {
      photoUrl: null,
      id: 'p1',
      slug: 'product-1',
      name: 'Test Product',
      price: 100,
      stock: 50,
      sold: 10,
      views: 100,
      likes: 20,
      dislikes: 2,
      status: ProductStatus.published,
      type: ProductType.physical,
      metadata: {},
      media: [],
      storeId: 's1',
      category: { name: 'Category 1', description: 'Category 1', photoUrl: null },
      createdAt: new Date(),
      updatedAt: new Date(),
      decoration: null,
      title: null,
      description: null,
      body: null,
      sku: null,
      cost: null,
      discount: null,
      variant: null,
      verifiedAt: null,
      blockedAt: null,
    }

    const item: CartItem = {
      product,
      quantity: 1,
    }

    cart.add(item)
    cart.remove(item)

    assert.equal(cart.getAll().length, 0)
  })

  test('calculate subtotal', (ctx) => {
    const { assert } = ctx as any
    const cart = new CartService()
    const product1: ProductEntity = {
      photoUrl: null,
      id: 'p1',
      slug: 'product-1',
      name: 'Test Product 1',
      price: 100,
      stock: 50,
      sold: 10,
      views: 100,
      likes: 20,
      dislikes: 2,
      status: ProductStatus.published,
      type: ProductType.physical,
      metadata: {},
      media: [],
      storeId: 's1',
      category: { name: 'Category 1', description: 'Category 1', photoUrl: null },
      createdAt: new Date(),
      updatedAt: new Date(),
      decoration: null,
      title: null,
      description: null,
      body: null,
      sku: null,
      cost: null,
      discount: null,
      variant: null,
      verifiedAt: null,
      blockedAt: null,
    }

    const product2: ProductEntity = {
      id: 'p2',
      photoUrl: null,
      slug: 'product-2',
      name: 'Test Product 2',
      price: 200,
      stock: 30,
      sold: 5,
      views: 80,
      likes: 15,
      dislikes: 1,
      status: ProductStatus.published,
      type: ProductType.physical,
      metadata: {},
      media: [],
      storeId: 's1',
      category: { name: 'Category 1', description: 'Category 1', photoUrl: null },
      createdAt: new Date(),
      updatedAt: new Date(),
      decoration: null,
      title: null,
      description: null,
      body: null,
      sku: null,
      cost: null,
      discount: null,
      variant: null,
      verifiedAt: null,
      blockedAt: null,
    }

    cart.add({ product: product1, quantity: 2 })
    cart.add({ product: product2, quantity: 1 })

    assert.equal(cart.getSubtotal(), 400)
  })

  test('calculate total with shipping', (ctx) => {
    const { assert } = ctx as any
    const cart = new CartService()
    const product: ProductEntity = {
      id: 'p1',
      slug: 'product-1',
      name: 'Test Product',
      price: 100,
      photoUrl: null,
      stock: 50,
      sold: 10,
      views: 100,
      likes: 20,
      dislikes: 2,
      status: ProductStatus.published,
      type: ProductType.physical,
      metadata: {},
      media: [],
      storeId: 's1',
      category: { name: 'Category 1', description: 'Category 1', photoUrl: null },
      createdAt: new Date(),
      updatedAt: new Date(),
      decoration: null,
      title: null,
      description: null,
      body: null,
      sku: null,
      cost: null,
      discount: null,
      variant: null,
      verifiedAt: null,
      blockedAt: null,
    }

    cart.add({ product, quantity: 2 })
    cart.setShippingAddress({
      name: null,
      phone: null,
      city: 'Bab Ezzouar',
      state: '16',
      street: null,
      country: 'dz',
      type: ShippingType.home,
    })
    // A Cloud quote controller patches the instance (storefront quote.ts).
    cart.getShippingPriceForType = (type) => (type === ShippingType.home ? 50 : null)

    assert.equal(cart.getTotal(), 250)
  })

  test('calculate total with addons', (ctx) => {
    const { assert } = ctx as any
    const cart = new CartService()

    const product: ProductEntity = {
      photoUrl: null,
      id: 'p1',
      slug: 'product-1',
      name: 'Test Product 1',
      price: 100,
      stock: 50,
      sold: 10,
      views: 100,
      likes: 20,
      dislikes: 2,
      status: ProductStatus.published,
      type: ProductType.physical,
      metadata: {},
      media: [],
      storeId: 's1',
      category: { name: 'Category 1', description: 'Category 1', photoUrl: null },
      addons: [
        {
          title: 'Extra Cheese',
          subtitle: 'Add more cheese',
          price: 10,
        },
        {
          title: 'Extra Sauce',
          subtitle: 'Add more sauce',
          price: 5,
        },
      ],
      createdAt: new Date(),
      updatedAt: new Date(),
      decoration: null,
      title: null,
      description: null,
      body: null,
      sku: null,
      cost: null,
      discount: null,
      variant: null,
      verifiedAt: null,
      blockedAt: null,
    }

    // Add product with 2 quantity and 2 addons
    cart.add({
      product,
      quantity: 2,
      addons: {
        'Extra Cheese': 1, // 1 extra cheese
        'Extra Sauce': 2, // 2 extra sauce
      },
    })

    // Base product price: 100 * 2 = 200
    // Addon prices: (10 * 1) + (5 * 2) = 20
    // Expected total: 220
    assert.equal(cart.getSubtotal(), 220)
  })
})

// Helper functions for shipping price tests
const createProduct = (overrides: Partial<ProductEntity> = {}): ProductEntity => ({
  id: 'p1',
  photoUrl: null,
  slug: 'product-1',
  name: 'Test Product',
  price: 100,
  stock: 50,
  sold: 10,
  views: 100,
  likes: 20,
  dislikes: 2,
  status: ProductStatus.published,
  type: ProductType.physical,
  metadata: {},
  media: [],
  storeId: 's1',
  category: { name: 'Category 1', description: 'Category 1', photoUrl: null },
  createdAt: new Date(),
  updatedAt: new Date(),
  decoration: null,
  title: null,
  description: null,
  body: null,
  sku: null,
  cost: null,
  discount: null,
  variant: null,
  verifiedAt: null,
  blockedAt: null,
  ...overrides,
})

const homeAddress = {
  name: null,
  phone: null,
  city: 'Bab Ezzouar',
  state: '16',
  street: null,
  country: 'dz',
  type: ShippingType.home,
}

test.group('CartService - Cloud shipping hooks', () => {
  test('base cart holds no rates: null / [] / 0', (ctx) => {
    const { assert } = ctx as any
    const cart = new CartService()
    cart.setCurrentItem({ product: createProduct(), quantity: 1 })
    cart.setShippingAddress(homeAddress)

    assert.isNull(cart.getShippingPriceForType(ShippingType.home))
    assert.deepEqual(cart.getAvailableShippingTypes(), [])
    assert.equal(cart.getShippingPrice(), 0)
    assert.equal(cart.getTotal(), 100)
  })

  test('getShippingPrice uses an overridden getShippingPriceForType for the address type', (ctx) => {
    const { assert } = ctx as any
    const cart = new CartService()
    cart.setCurrentItem({ product: createProduct(), quantity: 1 })
    cart.getShippingPriceForType = (type) =>
      type === ShippingType.home ? 600 : type === ShippingType.pickup ? 400 : null

    assert.equal(cart.getShippingPrice(), 0, 'no state yet')
    cart.setShippingAddress(homeAddress)
    assert.equal(cart.getShippingPrice(), 600)
    cart.updateShippingAddress({ type: ShippingType.pickup })
    assert.equal(cart.getShippingPrice(), 400)
    cart.updateShippingAddress({ type: ShippingType.store })
    assert.equal(cart.getShippingPrice(), 0)
  })

  test('free-shipping offer returns 0 even with a quoted fee', (ctx) => {
    const { assert } = ctx as any
    const cart = new CartService()
    const product = createProduct({
      offers: [{ code: 'free', title: 'Free', freeShipping: true } as any],
    })
    cart.setCurrentItem({ product, quantity: 1, offer: product.offers![0] })
    cart.setShippingAddress(homeAddress)
    cart.getShippingPriceForType = () => 600

    assert.equal(cart.getShippingPrice(), 0)
  })

  test('wrapping like the storefront quote controller keeps the fallback', (ctx) => {
    const { assert } = ctx as any
    const cart = new CartService()
    cart.setCurrentItem({ product: createProduct(), quantity: 1 })
    cart.setShippingAddress(homeAddress)
    const origGet = cart.getShippingPrice
    const origForType = cart.getShippingPriceForType
    let quoted: number | undefined
    cart.getShippingPrice = () => quoted ?? origGet.call(cart)
    cart.getShippingPriceForType = (type) => quoted ?? origForType.call(cart, type)

    assert.equal(cart.getShippingPrice(), 0)
    assert.isNull(cart.getShippingPriceForType(ShippingType.home))
    quoted = 650
    assert.equal(cart.getShippingPrice(), 650)
    assert.equal(cart.getTotal(), 750)
  })
})

test.group('CartService offer quantity clamp', () => {
  test('null maxQuantity must not zero quantity when default offer applies', (ctx) => {
    const { assert } = ctx as any
    const cart = new CartService()
    const product = createProduct({
      price: 0,
      defaultOfferCode: 'pack3',
      forceOffer: true,
      offers: [
        {
          code: 'pack3',
          title: '3 pack',
          price: 1400,
          minQuantity: 3,
          maxQuantity: null as unknown as number,
        },
      ],
    })

    cart.setCurrentItem({ product, quantity: 1 })
    const item = cart.getCurrentItem()!
    assert.equal(item.offer?.code, 'pack3')
    assert.equal(item.quantity, 3)
    assert.equal(cart.getItemTotal(item), 4200)
  })

  test('undefined maxQuantity still clamps to minQuantity', (ctx) => {
    const { assert } = ctx as any
    const cart = new CartService()
    const product = createProduct({
      price: 100,
      defaultOfferCode: 'min2',
      offers: [
        {
          code: 'min2',
          title: 'Buy 2',
          price: 90,
          minQuantity: 2,
        },
      ],
    })

    cart.setCurrentItem({ product, quantity: 1 })
    assert.equal(cart.getCurrentItem()!.quantity, 2)
    assert.equal(cart.getItemTotal(cart.getCurrentItem()!), 180)
  })

  test('null offer.price must not wipe catalog price', (ctx) => {
    const { assert } = ctx as any
    const cart = new CartService()
    const product = createProduct({
      price: 500,
      offers: [
        {
          code: 'ship',
          title: 'Free ship',
          price: null as unknown as number,
          freeShipping: true,
          minQuantity: 1,
        },
      ],
    })

    cart.setCurrentItem({
      product,
      quantity: 2,
      offer: product.offers![0],
    })
    assert.equal(cart.getItemTotal(cart.getCurrentItem()!), 1000)
  })
})
