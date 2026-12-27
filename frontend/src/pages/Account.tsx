import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { api, getErrorMessage, type OrderDto, type ReviewDto, type UserRole } from '../api';
import { OrderReview } from '../components/Reviews';
import { roleHome, roleLabels, useAuth } from '../auth';
import { formatAddress, money, statusLabel } from '../dishes';
import { Icon } from '../shared';

export function Auth({ register = false }: { register?: boolean }) {
  const { search } = useLocation();
  const navigate = useNavigate();
  const { user, loading, login, register: registerUser } = useAuth();
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const params = new URLSearchParams(search);
  const rawNext = params.get('next');
  const nextPath = rawNext
    ? rawNext.startsWith('/')
      ? rawNext
      : '/' + rawNext
    : '';

  function targetFor(role: UserRole) {
    if (
      role === 'client' &&
      nextPath &&
      nextPath !== '/login' &&
      nextPath !== '/register'
    ) {
      return nextPath;
    }
    return roleHome(role);
  }

  useEffect(() => {
    if (!loading && user) {
      navigate(targetFor(user.role), { replace: true });
    }
    // targetFor зависит только от nextPath и роли; пересчитываем при смене user/loading.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, loading, nextPath, navigate]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const data = new FormData(event.currentTarget);
    const email = String(data.get('email') ?? '').trim();
    const password = String(data.get('password') ?? '');

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setMessage('Введите корректный email.');
      return;
    }
    if (password.length < 6) {
      setMessage('Пароль должен содержать минимум 6 символов.');
      return;
    }
    if (register) {
      const confirm = String(data.get('confirm') ?? '');
      if (confirm !== password) {
        setMessage('Пароли не совпадают.');
        return;
      }
    }

    setSubmitting(true);
    setMessage('');
    try {
      const loggedIn = register
        ? await registerUser(
            email,
            password,
            String(data.get('role') ?? 'client') as UserRole,
          )
        : await login(email, password);
      navigate(targetFor(loggedIn.role), { replace: true });
    } catch (error) {
      setMessage(getErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="wrap auth-page" id="page">
      <form
        className="panel auth"
        onSubmit={submit}
        onChange={() => {
          if (!submitting) setMessage('');
        }}
      >
        <h1>{register ? 'Регистрация' : 'Вход в аккаунт'}</h1>
        <div className="tabs">
          <Link className={!register ? 'selected' : ''} to={'/login' + search}>
            Вход
          </Link>
          <Link
            className={register ? 'selected' : ''}
            to={'/register' + search}
          >
            Регистрация
          </Link>
        </div>
        {register && (
          <label className="field">
            Роль
            <select name="role" defaultValue="client">
              <option value="client">Клиент</option>
              <option value="courier">Курьер</option>
              <option value="admin">Администратор</option>
            </select>
          </label>
        )}
        <label className="field">
          Email
          <input
            type="email"
            name="email"
            autoComplete="email"
            required
            maxLength={255}
          />
        </label>
        <label className="field">
          Пароль
          <input
            type="password"
            name="password"
            autoComplete={register ? 'new-password' : 'current-password'}
            required
            minLength={6}
            maxLength={128}
          />
        </label>
        {register && (
          <label className="field">
            Повторите пароль
            <input
              type="password"
              name="confirm"
              autoComplete="new-password"
              required
              minLength={6}
              maxLength={128}
            />
          </label>
        )}
        <button className="primary wide" disabled={submitting}>
          {submitting
            ? 'Подождите…'
            : register
              ? 'Зарегистрироваться'
              : 'Войти'}
        </button>
        <p className="hint" role="status">
          {message}
        </p>
        {nextPath === '/checkout' && (
          <Link className="back" to="/checkout">
            ← К заказу
          </Link>
        )}
      </form>
    </main>
  );
}

export function Account({ history = false }: { history?: boolean }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  if (!user) return null;

  function handleLogout() {
    logout();
    navigate('/');
  }

  return (
    <main id="page" className="wrap narrow">
      {history && (
        <Link className="back" to="/account">
          ← В личный кабинет
        </Link>
      )}
      <h1>{history ? 'История заказов' : 'Личный кабинет'}</h1>
      {history ? (
        <OrdersHistory />
      ) : (
        <>
          <section className="panel profile">
            <span className="brand-icon">
              <Icon name="user" />
            </span>
            <div>
              <strong>{user.email}</strong>
              <small>{roleLabels[user.role]}</small>
            </div>
            <button className="outline" onClick={handleLogout}>
              Выйти
            </button>
          </section>
          <Link className="outline wide" to="/account/orders">
            История заказов →
          </Link>
        </>
      )}
    </main>
  );
}

function OrdersHistory() {
  const [orders, setOrders] = useState<OrderDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [payingId, setPayingId] = useState('');
  const [reviews, setReviews] = useState<ReviewDto[]>();
  const [reviewError, setReviewError] = useState('');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    setReviewError('');
    api.reviews.mine()
      .then(rows => { if (active) setReviews(rows); })
      .catch(err => { if (active) setReviewError(getErrorMessage(err)); });
    return () => { active = false; };
  }, [retry]);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setOrders(await api.orders.list());
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function pay(order: OrderDto) {
    if (payingId) return;
    setPayingId(order.id);
    setNotice('');
    setError('');
    try {
      const updated = await api.orders.pay(order.id);
      setOrders((prev) =>
        prev.map((item) => (item.id === order.id ? updated : item)),
      );
      setNotice(`Заказ №${order.orderNumber} оплачен.`);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setPayingId('');
    }
  }

  if (loading && !orders.length) {
    return <p role="status">Загрузка заказов…</p>;
  }

  if (error && !orders.length) {
    return (
      <section className="panel">
        <p role="alert" className="error">
          {error}
        </p>
        <button className="outline" onClick={load}>
          Повторить
        </button>
      </section>
    );
  }

  return (
    <>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {reviewError && <div className="notice" role="alert">
        Не удалось загрузить ваши отзывы. {reviewError}
        <button className="outline" onClick={() => setRetry(value => value + 1)}>Повторить</button>
      </div>}
      <p role="status" className="hint">
        {notice}
      </p>
      {!orders.length ? (
        <section className="panel">
          <p>Заказов пока нет.</p>
          <Link className="primary wide" to="/">
            Перейти в меню
          </Link>
        </section>
      ) : (
        <section className="orders" aria-label="Мои заказы">
          {orders.map((order) => (
            <article
              className="panel order-card"
              key={order.id}
              aria-label={`Заказ №${order.orderNumber}`}
            >
              <div className="actions">
                <h3>Заказ №{order.orderNumber}</h3>
                <span className="badge">{statusLabel(order.status)}</span>
              </div>
              <small>
                {new Date(order.createdAt).toLocaleString('ru-RU')}
              </small>
              {order.restaurant && (
                <p className="hint">
                  {order.restaurant.name} · {order.restaurant.address}
                </p>
              )}
              {order.deliveryAddress && (
                <p className="hint">{formatAddress(order.deliveryAddress)}</p>
              )}
              {order.items && order.items.length > 0 && (
                <ul className="order-items">
                  {order.items.map((item) => (
                    <li key={item.id}>
                      <span>
                        {item.dishName ?? `Блюдо #${item.dishId}`} ×{' '}
                        {item.quantity}
                      </span>
                      <strong>
                        {money(item.total ?? item.priceAtOrder * item.quantity)}
                      </strong>
                    </li>
                  ))}
                </ul>
              )}
              <div className="total">
                Итого <span>{money(order.total)}</span>
              </div>
              {order.status === 'awaiting_payment' && (
                <button
                  className="primary wide"
                  disabled={payingId === order.id}
                  onClick={() => pay(order)}
                >
                  {payingId === order.id ? 'Оплата…' : 'Оплатить'}
                </button>
              )}
              {reviews && order.restaurantId && <OrderReview
                orderId={order.id}
                review={reviews.find(row => row.orderId === order.id)}
                onChange={saved => setReviews(prev => {
                  const others = (prev ?? []).filter(row => row.orderId !== order.id);
                  return saved ? [...others, saved] : others;
                })}
              />}
            </article>
          ))}
        </section>
      )}
    </>
  );
}
