import { type AxiosInstance } from 'axios'
import { ModelRepository, type ModelListOptions } from './repository.js'
import { type StateEntity } from '../../core/entities/state.js'

/**
 * Repository for managing State entities.
 * States have composite keys (countryCode + code) and can be nested under countries.
 * Read-only: Feeef Cloud owns geography; DZ `shippingState` is the Cloud state code (e.g. "16").
 */
export class StateRepository extends ModelRepository<StateEntity, never, never> {
  /**
   * Constructs a new StateRepository instance.
   * @param client The AxiosInstance used for making HTTP requests.
   */
  constructor(client: AxiosInstance) {
    super('states', client)
  }

  /**
   * Lists states, optionally filtered by country code.
   * @param options - The options for listing states, including countryCode filter.
   * @returns A Promise that resolves to a list of State entities.
   */
  async list(options?: ModelListOptions & { countryCode?: string }): Promise<any> {
    const { countryCode, ...listOptions } = options || {}
    const params = {
      ...listOptions.params,
      ...(countryCode && { country_code: countryCode }),
    }
    return super.list({ ...listOptions, params })
  }

  /**
   * Lists states for a specific country (nested route).
   * @param countryCode - The country code.
   * @param options - Optional list options.
   * @returns A Promise that resolves to a list of State entities.
   */
  async listByCountry(countryCode: string, options?: ModelListOptions): Promise<any> {
    const res = await this.client.get(`/countries/${countryCode}/states`, {
      params: {
        page: options?.page,
        offset: options?.offset,
        limit: options?.limit,
        ...options?.params,
      },
    })
    if (Array.isArray(res.data)) {
      return { data: res.data }
    } else {
      return {
        data: res.data.data,
        total: res.data.meta.total,
        page: res.data.meta.currentPage,
        limit: res.data.meta.perPage,
      }
    }
  }

  /**
   * Finds a state by country code and state code.
   * @param countryCode - The country code.
   * @param stateCode - The state code.
   * @param params - Optional query parameters.
   * @returns A Promise that resolves to the found State entity.
   */
  async findByCode(
    countryCode: string,
    stateCode: string,
    params?: Record<string, any>
  ): Promise<StateEntity> {
    const res = await this.client.get(`/countries/${countryCode}/states/${stateCode}`, { params })
    return res.data
  }

  /** Geography is read-only (Feeef Cloud owns it). */
  override async create(): Promise<StateEntity> {
    throw new Error('States are read-only')
  }

  /** Geography is read-only (Feeef Cloud owns it). */
  override async update(): Promise<StateEntity> {
    throw new Error('States are read-only')
  }

  /** Geography is read-only (Feeef Cloud owns it). */
  override async delete(): Promise<void> {
    throw new Error('States are read-only')
  }
}
