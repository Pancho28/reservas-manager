export interface IRestaurantZone {
  id: string;
  restaurantId: string;
  name: string;
  displayOrder: number;
  tablesCount?: number;
}
