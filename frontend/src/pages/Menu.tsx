import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { dishImage, dishPath, money, type Dish as MenuDish } from '../dishes';
import type { Cart } from '../cart';
import { Icon, Quantity } from '../shared';

const all = 'Все блюда';
const normalize = (text: string) =>
  text.trim().toLocaleLowerCase('ru').replaceAll('ё', 'е');

interface MenuProps {
  cart: Cart;
  dishes: MenuDish[];
  loading: boolean;
  error: string;
  onRetry: () => void;
}

export function Menu({ cart, dishes, loading, error, onRetry }: MenuProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState(all);
  const [notice, setNotice] = useState('');

  const categories = useMemo(
    () => Array.from(new Set(dishes.map((dish) => dish.category).filter(Boolean))),
    [dishes],
  );

  const search = normalize(query);
  const visible = dishes.filter((dish) => {
    const matchesCategory = category === all || dish.category === category;
    const matchesSearch = normalize(dish.title ?? dish.name ?? '').includes(search);
    return matchesCategory && matchesSearch;
  });

  function add(id: string, delta: number) {
    const result = cart.change(id, delta);
    setNotice(result.ok ? '' : result.message ?? 'Не удалось изменить корзину.');
  }

  if (loading && !dishes.length) {
    return (
      <main className="wrap">
        <h1>Меню</h1>
        <p role="status">Загрузка меню…</p>
      </main>
    );
  }

  if (error && !dishes.length) {
    return (
      <main className="wrap">
        <h1>Меню</h1>
        <section className="panel">
          <p role="alert" className="error">
            {error}
          </p>
          <button className="outline" onClick={onRetry}>
            Повторить
          </button>
        </section>
      </main>
    );
  }

  return (
    <main className="wrap">
      <h1>Меню</h1>
      <p className="subtitle">Выберите блюда для доставки</p>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <label className="search">
        <span className="sr">Поиск по названию блюда</span>
        <input
          type="search"
          placeholder="Поиск по названию блюда"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setNotice('');
          }}
        />
      </label>
      <div id="filters" role="group" aria-label="Категории блюд">
        <button
          className="filter"
          aria-pressed={category === all}
          onClick={() => {
            setCategory(all);
            setNotice('');
          }}
        >
          {all}
        </button>
        {categories.map((item) => (
          <button
            key={item}
            className="filter"
            aria-pressed={category === item}
            onClick={() => {
              setCategory(item);
              setNotice('');
            }}
          >
            <Icon name="cutlery" />
            {item}
          </button>
        ))}
      </div>
      {notice && (
        <p role="alert" className="notice">
          {notice}
        </p>
      )}
      {!visible.length && (
        <div className="panel">
          <p role="status">Блюда не найдены</p>
          <button
            className="outline"
            onClick={() => {
              setQuery('');
              setCategory(all);
              setNotice('');
            }}
          >
            Сбросить поиск и фильтр
          </button>
        </div>
      )}
      <section id="menu" aria-label="Блюда меню">
        {visible.map((dish) => {
          const image = dishImage(dish);
          const available =
            dish.isAvailable !== false &&
            (dish.stock === undefined || dish.stock > 0);
          return (
            <article key={dish.id} className="card">
              <Link to={dishPath(dish)} tabIndex={-1} aria-hidden="true">
                {image ? (
                  <img src={image} alt="" />
                ) : (
                  <div className="placeholder">
                    <Icon name="cutlery" />
                  </div>
                )}
              </Link>
              <div className="details">
                <h3>
                  <Link to={dishPath(dish)}>{dish.title}</Link>
                </h3>
                {dish.restaurantName && (
                  <p className="description">{dish.restaurantName}</p>
                )}
                <p className="description">{dish.description}</p>
                <div className="actions">
                  <strong>{money(dish.price)}</strong>
                  {cart.quantities[dish.id] ? (
                    <Quantity
                      name={dish.title}
                      value={cart.quantities[dish.id]}
                      onChange={(delta) => add(dish.id, delta)}
                    />
                  ) : (
                    <button
                      className="primary"
                      disabled={!available}
                      onClick={() => add(dish.id, 1)}
                    >
                      {available ? 'В корзину' : 'Нет в наличии'}
                    </button>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </section>
    </main>
  );
}

export function Dish({ dish, cart }: { dish: MenuDish; cart: Cart }) {
  const [quantity, setQuantity] = useState(1);
  const [message, setMessage] = useState('');
  const navigate = useNavigate();
  const image = dishImage(dish);
  const available =
    dish.isAvailable !== false && (dish.stock === undefined || dish.stock > 0);

  function add() {
    const result = cart.change(dish.id, quantity);
    if (!result.ok) {
      setMessage(result.message ?? 'Не удалось добавить блюдо.');
      return;
    }
    navigate('/cart');
  }

  return (
    <main className="wrap" id="page">
      <Link className="back" to="/">
        ← Назад в меню
      </Link>
      <article className="dish">
        {image ? (
          <img src={image} alt={dish.title} />
        ) : (
          <div className="placeholder">
            <Icon name="cutlery" />
          </div>
        )}
        <div>
          <h1>{dish.title}</h1>
          {dish.restaurantName && <p className="subtitle">{dish.restaurantName}</p>}
          <p>{dish.description}</p>
          <h2>{money(dish.price)}</h2>
          <div className="buy">
            <Quantity
              name={dish.title}
              value={quantity}
              min={1}
              onChange={(delta) => setQuantity((q) => Math.max(1, q + delta))}
            />
            <button className="primary" disabled={!available} onClick={add}>
              {available
                ? `В корзину · ${money(quantity * dish.price)}`
                : 'Нет в наличии'}
            </button>
          </div>
          {message && (
            <p role="alert" className="error">
              {message}
            </p>
          )}
        </div>
      </article>
    </main>
  );
}
