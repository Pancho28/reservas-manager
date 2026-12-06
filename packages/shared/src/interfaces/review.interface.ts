export interface ICreateReviewPayload {
  reservationId: string;
  manageToken: string;
  ratingFood: number; // 1 a 5
  ratingAmbiance: number; // 1 a 5
  ratingService: number; // 1 a 5
  comment?: string;
}

export interface IReviewDetail {
  id: string;
  reservationId: string;
  restaurantId: string;
  ratingFood: number;
  ratingAmbiance: number;
  ratingService: number;
  overallScore: number;
  comment?: string | null;
  createdAt: string;
}

export interface ICreateReviewResponse {
  id: string;
  overallScore: number;
  createdAt: string;
}

export interface IRestaurantReviewPublicItem {
  id: string;
  customerName: string;
  ratingFood: number;
  ratingAmbiance: number;
  ratingService: number;
  overallScore: number;
  comment: string | null;
  createdAt: string;
}

export interface IReviewDispatchJobPayload {
  reservationId: string;
  restaurantId: string;
  guestEmail: string;
  guestName: string;
}

export interface ISaasRestaurantMetricItem {
  restaurantId: string;
  name: string;
  slug: string;
  totalReservations: number;
  attendedReservations: number;
  noShowReservations: number;
  avgRating: number;
  totalReviews: number;
}

export interface ISaasAnalyticsSummary {
  totalUsers: number;
  totalRestaurants: number;
  totalReservations: number;
  reservationsByStatus: {
    PENDING: number;
    CONFIRMED: number;
    ATTENDED: number;
    CANCELLED: number;
    NO_SHOW: number;
  };
  attendanceRate: number;
  noShowRate: number;
  totalReviews: number;
  averageScores: {
    overall: number;
    food: number;
    ambiance: number;
    service: number;
  };
  topRestaurants: ISaasRestaurantMetricItem[];
}
