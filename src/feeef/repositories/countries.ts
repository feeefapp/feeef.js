import { type AxiosInstance } from 'axios'
import { ModelRepository } from './repository.js'
import { type CountryEntity } from '../../core/entities/country.js'

/**
 * Repository for Country entities. Read-only: Feeef Cloud owns geography.
 */
export class CountryRepository extends ModelRepository<CountryEntity, never, never> {
  /**
   * Constructs a new CountryRepository instance.
   * @param client The AxiosInstance used for making HTTP requests.
   */
  constructor(client: AxiosInstance) {
    super('countries', client)
  }

  /**
   * Finds a country by its code (ID is the country code).
   * @param code - The country code (ISO 3166-1 alpha-2).
   * @param params - Optional query parameters.
   * @returns A Promise that resolves to the found Country entity.
   */
  async findByCode(code: string, params?: Record<string, any>): Promise<CountryEntity> {
    return this.find({ id: code.toUpperCase(), params })
  }

  /** Geography is read-only (Feeef Cloud owns it). */
  override async create(): Promise<CountryEntity> {
    throw new Error('Countries are read-only')
  }

  /** Geography is read-only (Feeef Cloud owns it). */
  override async update(): Promise<CountryEntity> {
    throw new Error('Countries are read-only')
  }

  /** Geography is read-only (Feeef Cloud owns it). */
  override async delete(): Promise<void> {
    throw new Error('Countries are read-only')
  }
}
