import { dbValueToStatus, OrderStatusValue } from './status';
import { toMoneyNumber, toMoneyString } from './money';

type NumericLike = { toString(): string } | string | number;

export interface UserEntity {
  id: bigint;
  email: string;
  passwordHash?: string;
  role: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface RestaurantEntity {
  id: bigint;
  name: string;
  address: string;
  phone: string | null;
  isActive: boolean;
  ratingAvg: NumericLike | null;
  ratingCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface DishEntity {
  id: bigint;
  restaurantId: bigint;
  name: string;
  description: string | null;
  price: NumericLike;
  stock: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  restaurant?: RestaurantEntity | null;
}

export interface AddressEntity {
  id: bigint;
  userId: bigint;
  street: string;
  houseNumber: string;
  entrance: string | null;
  floor: string | null;
  apartment: string | null;
  city: string;
  country: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface OrderItemEntity {
  id: bigint;
  orderId: bigint;
  dishId: bigint;
  quantity: number;
  priceAtOrder: NumericLike;
  createdAt: Date;
  dish?: DishEntity | null;
}

export interface OrderEntity {
  id: bigint;
  orderNumber: string;
  restaurantId: bigint | null;
  userId: bigint;
  deliveryAddressId: bigint;
  assignedCourierId: bigint | null;
  status: OrderStatusValue;
  totalPrice: NumericLike;
  createdAt: Date;
  updatedAt: Date;
  restaurant?: RestaurantEntity | null;
  user?: UserEntity | null;
  assignedCourier?: UserEntity | null;
  deliveryAddress?: AddressEntity | null;
  orderItems?: OrderItemEntity[];
}

export interface ReviewEntity {
  id: bigint;
  userId: bigint;
  restaurantId: bigint;
  orderId: bigint;
  rating: number;
  comment: string | null;
  createdAt: Date;
}

export interface UserReviewEntity extends ReviewEntity {
  user?: Pick<UserEntity, 'id' | 'email'> | null;
  order?: { id: bigint; orderNumber?: string } | null;
}

export function mapUser(user: UserEntity) {
  return {
    id: user.id.toString(),
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export function mapRestaurant(restaurant: RestaurantEntity) {
  return {
    id: restaurant.id.toString(),
    name: restaurant.name,
    address: restaurant.address,
    phone: restaurant.phone,
    isActive: restaurant.isActive,
    ratingAvg: toMoneyNumber(restaurant.ratingAvg ?? 0),
    ratingCount: restaurant.ratingCount,
    createdAt: restaurant.createdAt,
    updatedAt: restaurant.updatedAt,
  };
}

export function mapAddress(address: AddressEntity) {
  return {
    id: address.id.toString(),
    userId: address.userId.toString(),
    street: address.street,
    houseNumber: address.houseNumber,
    entrance: address.entrance,
    floor: address.floor,
    apartment: address.apartment,
    city: address.city,
    country: address.country,
    createdAt: address.createdAt,
    updatedAt: address.updatedAt,
  };
}

export function mapDish(dish: DishEntity) {
  const restaurantActive = dish.restaurant ? dish.restaurant.isActive : true;
  const isAvailable =
    dish.isActive && dish.stock > 0 && restaurantActive;

  return {
    id: dish.id.toString(),
    title: dish.name,
    name: dish.name,
    description: dish.description ?? '',
    category: 'Основное',
    price: toMoneyNumber(dish.price),
    stock: dish.stock,
    isActive: dish.isActive,
    isAvailable,
    restaurantId: dish.restaurantId.toString(),
    restaurantName: dish.restaurant?.name,
    createdAt: dish.createdAt,
    updatedAt: dish.updatedAt,
  };
}

export function mapOrderItem(item: OrderItemEntity) {
  const priceAtOrder = toMoneyNumber(item.priceAtOrder);

  return {
    id: item.id.toString(),
    orderId: item.orderId.toString(),
    dishId: item.dishId.toString(),
    dishName: item.dish?.name,
    quantity: item.quantity,
    priceAtOrder,
    total: toMoneyNumber(
      Number((priceAtOrder * item.quantity).toFixed(2)),
    ),
    createdAt: item.createdAt,
  };
}

export function mapOrder(order: OrderEntity) {
  return {
    id: order.id.toString(),
    orderNumber: order.orderNumber,
    status: order.status,
    statusRu: dbValueToStatus(order.status),
    total: toMoneyNumber(order.totalPrice),
    totalPrice: toMoneyNumber(order.totalPrice),
    totalPriceValue: toMoneyString(order.totalPrice),
    restaurantId: order.restaurantId ? order.restaurantId.toString() : null,
    restaurant: order.restaurant ? mapRestaurant(order.restaurant) : null,
    userId: order.userId.toString(),
    user: order.user ? mapUser(order.user) : undefined,
    deliveryAddressId: order.deliveryAddressId.toString(),
    deliveryAddress: order.deliveryAddress
      ? mapAddress(order.deliveryAddress)
      : null,
    assignedCourierId: order.assignedCourierId
      ? order.assignedCourierId.toString()
      : null,
    assignedCourier: order.assignedCourier
      ? mapUser(order.assignedCourier)
      : null,
    items: order.orderItems ? order.orderItems.map(mapOrderItem) : undefined,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  };
}

export function mapReview(review: UserReviewEntity) {
  return {
    id: review.id.toString(),
    userId: review.userId.toString(),
    restaurantId: review.restaurantId.toString(),
    orderId: review.orderId.toString(),
    rating: review.rating,
    comment: review.comment,
    user: review.user
      ? { id: review.user.id.toString(), email: review.user.email }
      : undefined,
    order: review.order
      ? {
          id: review.order.id.toString(),
          orderNumber: review.order.orderNumber,
        }
      : undefined,
    createdAt: review.createdAt,
  };
}
