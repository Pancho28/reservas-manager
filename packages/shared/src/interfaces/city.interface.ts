export interface ICity {
  id: string;
  name: string;
  slug: string;
  country: string;
  timezone: string;
  isActive: boolean;
  restaurantCount?: number;
  createdAt?: string | Date;
}
