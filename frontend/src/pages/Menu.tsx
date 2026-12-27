import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api, getErrorMessage, type RestaurantDto } from '../api';
import { Rating, RestaurantReviews } from '../components/Reviews';
import { dishImage, dishPath, money, type Dish as MenuDish } from '../dishes';
import { portionLimit, type Cart } from '../cart';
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
  const [params, setParams] = useSearchParams();
  const restaurantId = params.get('restaurant');
  const [restaurants, setRestaurants] = useState<RestaurantDto[]>([]);
  const [restaurantError, setRestaurantError] = useState('');
  const [retry, setRetry] = useState(0);
  const selected = restaurants.find(row => row.id === restaurantId);

  useEffect(() => {
    let active = true;
    setRestaurantError('');
    api.restaurants.listPublic()
      .then(rows => { if (active) setRestaurants(rows.filter(row => row.isActive)); })
      .catch(err => { if (active) setRestaurantError(getErrorMessage(err)); });
    return () => { active = false; };
  }, [retry]);

  function choose(id?: string) {
    setParams(id ? { restaurant: id } : {});
    setCategory(all);
    setQuery('');
    setNotice('');
  }

  const menu = useMemo(() => restaurantId
    ? dishes.filter(dish => dish.restaurantId === restaurantId)
    : dishes, [restaurantId, dishes]);

  const categories = useMemo(
    () => Array.from(new Set(menu.map((dish) => dish.category).filter(Boolean))),
    [menu],
  );

  const search = normalize(query);
  const visible = menu.filter((dish) => {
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
      <p className="subtitle">В один заказ можно добавить блюда из одного ресторана.</p>
      {restaurantError && <div className="notice" role="alert">
        Не удалось загрузить рестораны. {restaurantError}
        <button className="outline" onClick={() => setRetry(value => value + 1)}>Повторить</button>
      </div>}
      <div className="restaurants choices" role="group" aria-label="Рестораны">
        <button className="filter" aria-pressed={!restaurantId} onClick={() => choose()}>Все рестораны</button>
        {restaurants.map(row => <button key={row.id} className="filter"
          aria-pressed={restaurantId === row.id} onClick={() => choose(row.id)}>
          {row.name}
          {row.ratingCount > 0 && <span className="rating">★ {row.ratingAvg.toLocaleString('ru-RU')}</span>}
        </button>)}
      </div>
      {selected && <section className="panel venue">
        <div className="actions"><h2>{selected.name}</h2><Rating restaurant={selected} /></div>
        <p className="hint">{selected.address}{selected.phone && ' · ' + selected.phone}</p>
        <RestaurantReviews key={selected.id} id={selected.id} />
      </section>}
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
          const limit = portionLimit(dish);
          const available = limit > 0;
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
                {dish.restaurantName && dish.restaurantId && (
                  <button className="description venue-link" onClick={() => {
                    choose(dish.restaurantId);
                    window.scrollTo(0, 0);
                  }}>{dish.restaurantName}</button>
                )}
                <p className="description">{dish.description}</p>
                {available && dish.stock !== undefined && <p className="stock">В наличии · {dish.stock} порц.</p>}
                <div className="actions">
                  <strong>{money(dish.price)}</strong>
                  {cart.quantities[dish.id] ? (
                    <Quantity
                      name={dish.title}
                      value={cart.quantities[dish.id]}
                      max={limit}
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
  const [requested, setRequested] = useState(1);
  const [message, setMessage] = useState('');
  const navigate = useNavigate();
  const image = dishImage(dish);
  const inCart = cart.quantities[dish.id] ?? 0;
  const remaining = Math.max(0, portionLimit(dish) - inCart);
  const quantity = Math.min(requested, remaining);
  const available = dish.isAvailable !== false && remaining > 0;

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
      <Link className="back" to={dish.restaurantId ? `/?restaurant=${dish.restaurantId}` : '/'}>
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
          {dish.stock !== undefined && <p className="stock">В наличии · {dish.stock} порц. · В корзине {inCart}</p>}
          <div className="buy">
            {available && <Quantity
              name={dish.title}
              value={quantity}
              min={1}
              max={remaining}
              onChange={(delta) => setRequested(Math.min(remaining, Math.max(1, quantity + delta)))}
            />}
            {inCart > 0 && !remaining ? <Link to="/cart" className="outline">Достигнут лимит · В корзину →</Link> :
            <button className="primary" disabled={!available} onClick={add}>
              {available
                ? `В корзину · ${money(quantity * dish.price)}`
                : 'Нет в наличии'}
            </button>}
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
