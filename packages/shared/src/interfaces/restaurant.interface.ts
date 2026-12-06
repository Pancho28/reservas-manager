import { IOperatingHours } from './operating-hours.interface.js';
import { IRestaurantZone } from './zone.interface.js';

export interface IRestaurantListItem {
  id: string;
  cityId: string;
  cityName?: string;
  citySlug?: string;
  name: string;
  slug: string;
  description?: string | null;
  address: string;
  bannerUrl?: string | null;
  avgRating: number;
  totalReviews: number;
  isActive: boolean;
  maxPaxPerSlot?: number;
}

export interface IMarketplacePaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface IMarketplaceRestaurantsResponse {
  data: IRestaurantListItem[];
  meta: IMarketplacePaginationMeta;
}

export interface IRestaurantDetail extends IRestaurantListItem {
  maxPaxPerSlot: number;
  operatingHours: IOperatingHours[];
  zones: IRestaurantZone[];
  createdAt?: string | Date;
}
