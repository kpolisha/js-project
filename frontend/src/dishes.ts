export interface Dish {
  id: string;
  category: string;
  title: string;
  description: string;
  price: number;
}
export const dishes: Dish[] = [
  { id: 'burger', category: 'Бургеры', title: 'Классический бургер', description: 'Говядина, чеддер, овощи · 270 г', price: 390 },
  { id: 'pizza', category: 'Пицца', title: 'Пепперони', description: 'Пепперони, моцарелла · 30 см', price: 590 },
  { id: 'caesar', category: 'Салаты', title: 'Цезарь с курицей', description: 'Курица, салат, пармезан · 230 г', price: 340 },
  { id: 'fries', category: 'Закуски', title: 'Картофель фри', description: 'Хрустящий картофель · 130 г', price: 160 },
  { id: 'lemonade', category: 'Напитки', title: 'Лимонад с мятой', description: 'Лимон, мята, лёд · 350 мл', price: 180 },
  { id: 'cheesecake', category: 'Десерты', title: 'Чизкейк', description: 'Сливочный сыр, клубника · 140 г', price: 260 }
];

export const dishPath = (dish: Dish) => '/menu/' + (dish.id === 'burger' ? 'classic-burger' : dish.id);
export const photo = (dish: Dish) => new URL(`../assets/${dish.id}.jpg`, import.meta.url).href;
export const money = (value: number) => value.toLocaleString('ru-RU') + ' ₽';
