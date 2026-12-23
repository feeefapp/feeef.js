# 0.26.0

- Order protection can hide the store's pages, not only refuse the order: `countries.page`, `hostingNetwork.page` (`SecurityNetworkOption`) and `crawlers` (`SecurityCrawlersOption`: `search`, `ads`). `SecurityOptions` now also types `bots`, `botScore`, `hostingNetwork` and `challenge`.

# 0.25.0

- Delete messages: `conversations.deleteMessage(storeId, id, messageId, { everyone })`; `InboxMessage.deleted` (`MessageDeletion`) and `AccountCapabilities.delete` (`DeleteCapability`).
- Contact presence: `conversations.presence(storeId, id)` (`ContactPresence`) and `AccountCapabilities.presence`.

# 0.24.0

- Files in messages: `ff.messaging.files.send(storeId, file, options)` sends a file in 512 KB parts through feeef and resumes with only the missing parts (`ResumableUpload`: progress, cancel); `files.read` reads a file, or a range of it. `MediaContent.info` (`MediaInfo`) has the size, duration, waveform and a tiny preview.
- Reactions and replies: `conversations.react`, `InboxMessage.reactions` (`MessageReaction`) and `quote` (`MessageQuote`).
- `AccountCapabilities` says what an account carries: `media` (`MediaRule` per `MediaKind`), `reactions`, `replies`, `native`. **Breaking:** `max_sizes` is gone, read `media[kind].max_bytes`.
- A platform's own API: `platform` options on a send, and `accounts.call`.

# 0.23.0

- Link a `telegram_user` account by phone number: `AccountPairing.state` `code_needed` with `code_via` (`app`, `sms`, `call`); `accounts.pairing(storeId, accountId, phone)` makes Telegram send the login code and `accounts.code(storeId, accountId, code)` finishes it (`connected`, or `password_needed` and `accounts.password`).

# 0.22.0

- Unified messaging templates (contract `docs/messaging/templates-model.md`), a breaking change: `ff.messaging.templates` (`list` with `account` / `conversation` viewpoint, `get`, `create(CreateTemplate)`, `submit`, `update`, `delete`, `presets`, `test`) and `ff.messaging.variables(storeId, orderId?)` (the catalog, plus that order's `values`). New types `MessagingTemplate`, `TemplatePart`, `TemplateVariable`, `MessagingVariable(s)`, `CreateTemplate` (kinds `whatsapp`, `message`, `sequence`), `TemplatePatch`, `TemplateFilters`, `TemplatePreset`, `TemplateReason`; `templateQuickReplies(template)` reads the quick-reply ids and `templateContent(template)` reads a stored WhatsApp template back as editable content.
- Template sends: `TemplateContent {type:'template', template, variables?, order?}`; with `order` the backend fills the variables.
- `MessagingRule` and `MessagingConfirmation` name a template by id; `locale` and `variables` are gone.

# 0.21.0

- New messaging account kind `telegram_user` (a Telegram user account linked by QR, contract `docs/messaging/accounts-model.md` section 8): `AccountKind` gains `'telegram_user'`, `CreateAccount.telegramUser({ name })`, `MessagingAccount.capacity` (`AccountCapacity {level, new_chats_left, resets_at, wait_until}`, `null` for other kinds), `ff.messaging.accounts.password(storeId, accountId, password)` for the `password_needed` pairing state.
- Breaking rename: `WhatsAppPairing` is `AccountPairing` (state gains `password_needed`, new `password_hint`).

# 0.20.0

- Messaging accounts (contract `docs/messaging/accounts-model.md`), a breaking rename: "sender" is gone. New types `MessagingAccount`, `AccountRef`, `AccountKind`, `AccountOwner`, `AccountStatus`, `AccountFix`, `ConnectOption`, `MessagingAccounts {data, connect}`, `AccountCapabilities`, `WhatsAppPairing`.
- `ff.messaging.accounts`: `list`, `connect(storeId, CreateAccount)` (one constructor per kind: `CreateAccount.whatsappQr`, `whatsappBusinessFacebook`, `whatsappBusinessToken`, `telegramBot`, `sms`), `delete`, `pairing`, `syncTemplates`, `whatsappSignup`. The wire is Cloud's snake_case, like the inbox (`created_at`, `connection.phone_number_id`, `qr_expires_at`, `window_hours`); `CreateAccount` constructors take camelCase arguments. `integrations.messaging` stays camelCase.
- Inbox: `Conversation.sender` (`ConversationSender`) is now `account` (`AccountRef`); `InboxMessage.sender` is `account`; the `sender` filter / batch field / check body is `account`; `MessageCheckResult.sender` is `account`; `no_sender` is `no_account`.
- `store.integrations.messaging` is typed (`MessagingIntegration`): `{active, confirmation: {…, accounts}, updates: {accounts, rules}}`; `senderId` and per-rule `channels` are gone.

# 0.18.1

- Finance investors: `ff.finance.investors` (list, create, update, delete, `summary`, `detail`) with `FinanceInvestor`, `FinanceInvestorBalance`, `FinanceInvestorsSummary`. Money in by an investor is a `capital` transfer with `investorId`; money out is a `withdraw` with `investorId` and `equityKind` (`capital_return` or `profit_payout`). None of it touches profit.
- `ff.finance.transfers` (list, create, `void`, `reassign`) with `FinanceTransfer` / `CreateFinanceTransferInput`; `ff.finance.walletFlow` (cash in or out on one wallet, optional investor) returns `WalletFlowResult`.
- Image generations: `imageSize` takes 512 and 8K, plus `background` and `outputFormat`.
- Cloud images: `CloudImageCapabilities` gains `tasks` and `thinkingLevels`; `validateCloudImageSettings` accepts `task` and `thinkingLevel` when the model lists them.

# 0.17.0

- Address rules: `showState` / `showCity` choose whether the state and city fields show, separately from `requireState` / `requireCity` (a required field always shows).
- Worldwide addresses: orders gain `shippingZip`, `shippingAddress2` (entity, create / update inputs, `SendOrderSchema`) and read-only `shippingGeo` (`OrderGeoMatch`, `OrderGeoMatchMethod`). `StoreConfigs.address` holds per-country `AddressRules` overrides (`CityInputMode`, `AddressFieldMode`); `ff.stores.addressRules({ storeId, country })` returns the resolved rules (`StoreAddressRules`) and `defaults` (built-in + platform, without the store's overrides).
- Legacy shipping/geo model removed; shipping prices and geography come only from Feeef Cloud (`ff.orders.quoteShipping` / `ff.orders.calculate`, carrier-account quotes). Gone: `ShippingMethodEntity` / `ShippingMethodStatus` / `ShippingMethodPolicy` / `ShippingMethodCreateInput` / `ShippingMethodUpdateInput`, `ShippingPriceEntity` / `ShippingPriceStatus` / `ShippingPriceRates` / `ShippingStateRates` / `ShippingPriceType` / `ShippingPriceCreateInput` / `ShippingPriceUpdateInput` and the `getShippingPrice` / `isShippingAvailable` / `getAvailableShippingTypes` helpers, `ShippingMethodRepository` / `ShippingPriceRepository` (`ff.shippingMethods`, `ff.shippingPrices`) and their list options, `StoreEntity.defaultShippingRates` (+ create/update inputs), `shippingMethodId` / `shippingMethod` on products, orders and their inputs. `CartService` drops `setShippingMethod`, `getShippingMethod`, `updateShippingMethod` and `setShippingPrice`; `getShippingPriceForType` (base `null`), `getShippingPrice` (free shipping or no quote: `0`, else `getShippingPriceForType(address.type)`) and `getAvailableShippingTypes` (base `[]`) stay as hooks a Cloud quote controller overrides on the instance. Geo repositories are read-only: `createByCountry` / `updateByCountry` / `deleteByCountry` and `createByState` / `updateByState` / `deleteByState` are removed and `create` / `update` / `delete` on countries, states and cities throw; list / find / `findByCode` / `findByName` / `listByCountry` / `listByState` / `cities.search` stay. DZ addresses use `shippingState` = Cloud state code (`"16"`) and `shippingCity` = Cloud city name key.
- Ad pixels: Meta, TikTok and Snapchat share one list of event rules (`PixelEventRule`, `PixelEvents`, `DEFAULT_PIXEL_RULES`, `pixelCheckoutEvents`) in `StoreIntegrations.pixelEvents`, and a product may carry its own in `IntegrationsData.pixelEvents`. A rule sends each named platform its event when the order reaches a phase, a status of the store's catalog, or payment. The per-platform `objective`, `draftObjective` and `statusRules` fields and `PixelStatusRule` / `PixelStatusDimension` are removed; public pixel data keeps `objective` / `draftObjective`, now computed from the rules, and product pixel data gains `enabled` (false: the product's orders go to no pixel of that platform).
- Checkout protection settings are unified in `SecurityOptions`, and the old storefront-side protection fields are removed. `PublicStoreIntegrations.security`, `PublicSecurityIntegration` and `generatePublicStoreIntegrationSecurity` are gone too: storefronts no longer receive any protection setting.

# 0.16.0

- Template system v3.1 (`docs/template-system/SPEC.md`): `PackageKind` is `'template' | 'component'` (the `page` kind is gone); versions carry optional `codeHash` / `contentHash`.
- Store pages hold slot `content` (`SlotContent`, `{slots: {main: ContentNode[]}}`) instead of `root` and `data`; `PageNode` is now `ContentNode`.

# 0.14.3

- Export `customFields` order custom fields contract v2 helpers (`normalizeCustomFields`, `visibleCustomFields`, `validateOrderCustomFields`, `collectPricingAdjustments`, `coerceSubmittedCustomFields`).

# 0.14.2

- Match nullable product integration settings and accepted pixel event wire values to the API validation contract.

# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.14.1] - 2026-10-13

- Added `ff.withAiWorkflow(key, action)` for legacy AI actions. Persist the key before calling; replays recover the same Cloud jobs and charges without mutating shared request headers.
- Aligned nullable product options and delivery metadata with API payloads; tracking conversion now accepts only the fields it reads.

## [Unreleased]

### Removed

- `AI_BILLING`, `getLegacyAiBillingFlat`, `LegacyAiBillingFlat` (use `mergeAiModelsBilling` + `ResolvedAiModelsBilling`), the `AiRepository` alias (use `ImageGenerationsRepository`), and `CustomStatusMapping` with `StoreConfigs.customStatusMappings`/`customStatusEnabled` (use the orders-v1 status catalog).

### Added

- `ff.orders.quoteShipping({ storeId, items, shippingState, shippingCity?, shippingType? })`
  returns `{ shippingPrice: number | null }`, the fee `POST /orders/calculate`
  will charge (Cloud Parcel fees included). `calculate` now forwards
  `shippingCity` (commune) too. New types `ShippingQuoteOptions`, `ShippingQuote`.
- Public Meta, TikTok and Snap pixel entries (`generatePublicStoreIntegrations`)
  now carry `capi: boolean`: whether the pixel has a Conversions API key /
  access token (the value itself is never exposed). The storefront uses it to
  send Purchase/Lead from the browser only for platforms the server cannot
  cover (mode `client`, or a pixel without a key). New type
  `PublicPixelEntry`. Additive; the backend must depend on this version to
  emit the flag (and its own Snap override in `Store.publicIntegrations` must
  add it too).

## [0.13.0] - 2026-10-09

### BREAKING CHANGES

- **Public store security config** (`generatePublicStoreIntegrationSecurity`, the `security` block in the public store payload) is now numeric knobs only:

  ```ts
  { minTimeMs: number; duplicateWindowMs: number; submitCooldownMs: number } | null
  ```

  Values are milliseconds (0 = off); `null` when security is off. Rule names and outcomes are no longer published.

- **Removed exports**:
  - order helpers `isFakeOrderId`, `isFakeOrder`, `isWarningOrder` and `shouldSuppressPixelEvents`;
  - the old public option types `PublicSecurityOption`, `PublicSecurityOptions` and `PublicSecurityMinTimeOption`.

#### Migration

- Read `minTimeMs`, `duplicateWindowMs` and `submitCooldownMs` from the public security config instead of the old per-rule options, and handle `null`.
- Drop calls to the removed order helpers. Submit orders through the storefront (`submitFeeefOrder`) and decide on browser order events from your own submit result; nothing in an order's `id` or body classifies it.

### Added

- **Delivery**: exported canonical `ParcelCreate` / `ParcelUpdate` / related types (`src/delivery/parcel.ts`) and `DeliveryCarrierClient` (`src/delivery/delivery_carrier_client.ts`), aligned with the Feeef API parcel domain.

### Changed

- **Delivery / `ParcelCreate`** (breaking): rename — `codAmount` → `total`, `productsSummary` → `summary`, `parcelType` → `type`; added `pickupId`, `freeShipping`; `shippingType` typed as platform `ShippingType`. HTTP bridge still accepts legacy keys (`codAmount`, `productsSummary`, `parcelType`, `centerId`) server-side via `normalizeLegacyParcelCreatePatch`.

## [0.12.12] - 2026-08-14

### Added

- **Orders**: `OrderStatus.followup` (`'followup'`). Use after `accepted` when the order is confirmed but still needs action before `processing` or `completed`. Existing statuses are unchanged.

## [0.8.7] - 2025-03-21

### Added

- **Realtime (AdonisJS Transmit)**: `createFeeefTransmit`, `createFeeefTransmitFromAxios`, `transmitRootFromApiBaseUrl`, `FeeefTransmitHttpClient`, re-exports `Transmit` / `Subscription` from `@adonisjs/transmit-client`, and `RealtimeCrudEvent<T>` for typed payloads.
- Subscribe/unsubscribe POST requests include `Authorization` at request construction (fixes unreliable `beforeSubscribe` header mutation on frozen `Request` objects).

## [0.6.1] - 2025-12-36

- Bug fixes and performance improvements.

## [0.6.0] - 2025-12-26

- Initial release of version 0.6.0.
- Add deposits/transfers repositories.
- fix bugs.
- improve typesafety.

## [0.5.6] - 2024-03-08

### Fixed

- Fixed cart addon price calculation in `CartService.getItemTotal`
- Added test coverage for cart addon price calculations

## [0.5.1] - 2025-02-14

### Added

- Added `getShippingPriceForType` method to `CartService`

## [0.4.15] - 2024-03-21

### Added

- Enhanced `ProductOffer` interface with quantity constraints:
  - Added `minQuantity` field to specify minimum required quantity
  - Added `maxQuantity` field to specify maximum allowed quantity
- New quantity management in `CartService`:
  - Automatic quantity adjustment when applying offers with constraints
  - Smart clamping of quantities to stay within offer limits

### Changed

- Modified offer handling in cart to respect quantity constraints
- Updated `updateItemOffer` and `updateCurrentItemOffer` to handle quantity limits
- Improved error handling for offer applications

### Documentation

- Added comprehensive documentation for ProductOffer features
- Updated README with new offer constraint examples
- Added best practices for handling offer constraints

## [0.4.14] - Previous version

Initial tracked version.
