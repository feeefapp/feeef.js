import axios, { type AxiosInstance } from 'axios'
import { CloudAiApi } from '../ai/cloud_ai.js'
// Repositories
import { OrderRepository } from './repositories/orders.js'
import { OrdersV1Repository } from './repositories/orders_v1.js'
import { ProductRepository } from './repositories/products.js'
import { StoreRepository } from './repositories/stores.js'
import { UserRepository } from './repositories/users.js'
import { AppRepository } from './repositories/apps.js'
import { OAuthRepository } from './repositories/oauth.js'
import { CloudWalletRepository } from './repositories/cloud_wallet.js'
import { StoreCloudPaymentsRepository } from './repositories/store_cloud_payments.js'
import { PromoRepository } from './repositories/promos.js'
import { TransferRepository } from './repositories/transfers.js'
import { CategoryRepository } from './repositories/categories.js'
import { CountryRepository } from './repositories/countries.js'
import { StateRepository } from './repositories/states.js'
import { CityRepository } from './repositories/cities.js'
import { CurrencyRepository } from './repositories/currencies.js'
import { ShippingPriceRepository } from './repositories/shipping_prices.js'
import { ShippingMethodRepository } from './repositories/shipping_methods.js'
import { FeedbackRepository } from './repositories/feedbacks.js'
import { InventoryRepository } from './repositories/inventory.js'
import { FinanceRepository } from './repositories/finance.js'
import { ImagePromptTemplatesRepository } from './repositories/image_prompt_templates.js'
import { PackagesRepository } from './repositories/packages.js'
import { ImageGenerationsRepository } from './repositories/image_generations.js'
import { BrandStudiosRepository } from './repositories/brand_studios.js'
import { PostStudiosRepository } from './repositories/post_studios.js'
import { UiStudiosRepository } from './repositories/ui_studios.js'
import { ReviewsRepository } from './repositories/reviews.js'
// Services
import { CartService } from './services/cart.js'
import { ActionsService } from './services/actions.js'
import { NotificationsService } from './services/notifications.js'
import { StorageService } from './services/storage.js'
import { IntegrationFactory } from './services/integrations.js'

/**
 * Configuration options for the FeeeF module.
 */
export interface FeeeFConfig {
  /**
   * The API key to be used for authentication.
   */
  apiKey: string

  /**
   * An optional Axios instance to be used for making HTTP requests.
   */
  client?: AxiosInstance

  /**
   * Specifies whether caching should be enabled or disabled.
   * If set to a number, it represents the maximum number of seconds to cache the responses.
   * If set to `false`, caching will be disabled (5s).
   * cannot be less than 5 seconds
   */
  cache?: false | number

  /**
   * The base URL for the API.
   */
  baseURL?: string
}

/**
 * Represents the FeeeF class.
 */
export class FeeeF {
  /**
   * The API key used for authentication.
   */
  apiKey: string

  /**
   * The Axios instance used for making HTTP requests.
   */
  client: AxiosInstance

  /**
   * The repository for managing stores.
   */
  stores: StoreRepository

  /**
   * The repository for managing products.
   */
  products: ProductRepository

  /**
   * The repository for managing image prompt templates.
   */
  imagePromptTemplates: ImagePromptTemplatesRepository

  /**
   * The repository for managing async image generations.
   */
  imageGenerations: ImageGenerationsRepository

  ai: CloudAiApi

  /**
   * Brandstudio projects (`/ai/brand-studios`) — visual identity boards + assets.
   */
  brandStudios: BrandStudiosRepository

  /**
   * Poststudio projects (`/ai/post-studios`) — regional social / ad creatives.
   */
  postStudios: PostStudiosRepository

  /**
   * Uistudio projects (`/ai/ui-studios`) — UI mockups + canvas.
   */
  uiStudios: UiStudiosRepository

  /** Templates, components and store pages (template system v3) + marketplace. */
  packages: PackagesRepository

  /** Customer product reviews, the review page and merchant moderation. */
  reviews: ReviewsRepository

  /**
   * The repository for managing users.
   */
  users: UserRepository

  /**
   * The repository for managing developer-registered apps (OAuth clients).
   */
  apps: AppRepository

  /**
   * The repository for OAuth2 authorize/token/revoke/introspect operations.
   */
  oauth: OAuthRepository

  /**
   * The repository for managing orders.
   */
  orders: OrderRepository

  /**
   * Opencod Orders v1 — statuses catalog, counts, apply, confirm/reject doors.
   */
  ordersV1: OrdersV1Repository

  /**
   * Feeef Cloud wallet: balance, top-ups, manager review of manual top-ups.
   */
  cloudWallet: CloudWalletRepository

  /**
   * Store online payments through the merchant's Feeef Cloud project (OAuth link,
   * provider connections, checkout list).
   */
  storeCloudPayments: StoreCloudPaymentsRepository

  /**
   * The repository for managing transfers.
   */
  transfers: TransferRepository

  /**
   * The repository for managing promo codes (list, validate, create).
   */
  promos: PromoRepository

  /**
   * The repository for managing categories.
   */
  categories: CategoryRepository

  /**
   * The repository for managing countries.
   */
  countries: CountryRepository

  /**
   * The repository for managing states.
   */
  states: StateRepository

  /**
   * The repository for managing cities.
   */
  cities: CityRepository

  /**
   * The repository for managing currencies.
   */
  currencies: CurrencyRepository

  /**
   * The repository for managing shipping prices.
   */
  shippingPrices: ShippingPriceRepository

  /**
   * The repository for managing shipping methods.
   */
  shippingMethods: ShippingMethodRepository

  /**
   * The repository for managing feedbacks.
   */
  feedbacks: FeedbackRepository

  /**
   * The repository for managing inventory.
   */
  inventory: InventoryRepository

  /**
   * The repository for managing finance (procurement: suppliers, POs, receipts).
   */
  finance: FinanceRepository

  /**
   * The cart service for managing the cart.
   */
  cart: CartService

  /**
   * The actions service for performing various actions (file uploads, etc.)
   */
  actions: ActionsService

  /**
   * The notifications service for sending push notifications
   */
  notifications: NotificationsService

  /**
   * The storage service for uploading files
   */
  storage: StorageService

  /**
   * The integration factory for creating integration API instances
   */
  integrations: IntegrationFactory

  /**
   * Constructs a new instance of the FeeeF class.
   * @param {FeeeFConfig} config - The configuration object.
   * @param {string} config.apiKey - The API key used for authentication.
   * @param {AxiosInstance} config.client - The Axios instance used for making HTTP requests.
   * @param {boolean | number} config.cache - The caching configuration. Set to `false` to disable caching, or provide a number to set the cache TTL in milliseconds.
   */
  constructor({ apiKey, client, baseURL = 'http://localhost:3333/api/v1' }: FeeeFConfig) {
    this.apiKey = apiKey

    this.client = client || axios
    // set the api key
    this.client.defaults.headers.common['Authorization'] = `Bearer ${this.apiKey}`
    // set base url
    this.client.defaults.baseURL = baseURL
    // set accept header
    this.client.defaults.headers.common['Accept'] = 'application/json'
    this.client.defaults.headers.common['X-Requested-With'] = 'XMLHttpRequest'

    // Initialize repositories
    this.stores = new StoreRepository(this.client)
    this.products = new ProductRepository(this.client)
    this.imagePromptTemplates = new ImagePromptTemplatesRepository(this.client)
    this.imageGenerations = new ImageGenerationsRepository(this.client)
    this.ai = new CloudAiApi(this.client)
    this.brandStudios = new BrandStudiosRepository(this.client)
    this.postStudios = new PostStudiosRepository(this.client)
    this.uiStudios = new UiStudiosRepository(this.client)
    this.packages = new PackagesRepository(this.client)
    this.reviews = new ReviewsRepository(this.client)
    this.users = new UserRepository(this.client)
    this.apps = new AppRepository(this.client)
    this.oauth = new OAuthRepository(this.client)
    this.orders = new OrderRepository(this.client)
    this.ordersV1 = new OrdersV1Repository(this.client)
    this.cloudWallet = new CloudWalletRepository(this.client)
    this.storeCloudPayments = new StoreCloudPaymentsRepository(this.client)
    this.transfers = new TransferRepository(this.client)
    this.promos = new PromoRepository(this.client)
    this.categories = new CategoryRepository(this.client)
    this.countries = new CountryRepository(this.client)
    this.states = new StateRepository(this.client)
    this.cities = new CityRepository(this.client)
    this.currencies = new CurrencyRepository(this.client)
    this.shippingPrices = new ShippingPriceRepository(this.client)
    this.shippingMethods = new ShippingMethodRepository(this.client)
    this.feedbacks = new FeedbackRepository(this.client)
    this.inventory = new InventoryRepository(this.client)
    this.finance = new FinanceRepository(this.client)

    // Initialize services
    this.cart = new CartService()
    this.actions = new ActionsService(this.client)
    this.notifications = new NotificationsService(this.client)
    this.storage = new StorageService(this.client)
    this.integrations = new IntegrationFactory(this.client)
  }

  /**
   * Sets a header for all requests
   * @param {string} key - The header key.
   * @param {string} value - The header value.
   */
  /** Call paid `/ai/*` workflow routes with a caller-persisted Idempotency-Key, without mutating shared headers. */
  async withAiWorkflow<T>(key: string, action: (scoped: FeeeF) => Promise<T>): Promise<T> {
    if (!/^[\x21-\x7e]{1,200}$/.test(key))
      throw new Error('Persist an AI workflow key before sending')
    const client = axios.create({
      ...this.client.defaults,
      headers: { ...this.client.defaults.headers.common, 'Idempotency-Key': key },
    })
    return action(new FeeeF({ apiKey: this.apiKey, baseURL: this.client.defaults.baseURL, client }))
  }

  setHeader(key: string, value: string) {
    this.client.defaults.headers.common[key] = value
  }

  /**
   * Removes a header from the default headers.
   * @param {string} key - The key of the header to remove.
   */
  removeHeader(key: string) {
    delete this.client.defaults.headers.common[key]
  }
}
