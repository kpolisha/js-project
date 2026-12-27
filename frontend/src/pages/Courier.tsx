import { useCallback, useEffect, useState } from 'react';
import { api, getErrorMessage, type OrderDto } from '../api';
import { addressDetails, addressLine, money } from '../dishes';

type SectionKey = 'available' | 'delivering' | 'delivered';

const sections: {
  key: SectionKey;
  label: string;
  badge: string;
  empty: string;
}[] = [
  {
    key: 'available',
    label: 'Доступные',
    badge: 'Свободен',
    empty: 'Свободных заказов пока нет.',
  },
  {
    key: 'delivering',
    label: 'В пути',
    badge: 'В пути',
    empty: 'У вас пока нет активных доставок.',
  },
  {
    key: 'delivered',
    label: 'История',
    badge: 'Доставлен',
    empty: 'Здесь появятся выполненные доставки.',
  },
];

type OrdersBySection = Record<SectionKey, OrderDto[]>;

const emptyOrders: OrdersBySection = {
  available: [],
  delivering: [],
  delivered: [],
};

export function Courier() {
  const [orders, setOrders] = useState<OrdersBySection>(emptyOrders);
  const [status, setStatus] = useState<SectionKey>('available');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionId, setActionId] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [available, delivering, delivered] = await Promise.all([
        api.courier.available(),
        api.courier.my('delivering'),
        api.courier.my('delivered'),
      ]);
      setOrders({ available, delivering, delivered });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const current = sections.find((section) => section.key === status)!;
  const visible = orders[status];
  const totalCount =
    orders.available.length +
    orders.delivering.length +
    orders.delivered.length;

  function show(next: SectionKey) {
    setStatus(next);
    setConfirmId(null);
    setNotice('');
  }

  async function accept(order: OrderDto) {
    if (actionId) return;
    setActionId(order.id);
    setError('');
    setNotice('');
    try {
      await api.courier.accept(order.id);
      await load();
      setStatus('delivering');
      setNotice(`Заказ №${order.orderNumber} принят в доставку.`);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setActionId(null);
    }
  }

  async function deliver(order: OrderDto) {
    if (actionId) return;
    setActionId(order.id);
    setError('');
    setNotice('');
    try {
      await api.courier.deliver(order.id);
      await load();
      setConfirmId(null);
      setStatus('delivered');
      setNotice(`Заказ №${order.orderNumber} доставлен.`);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setActionId(null);
    }
  }

  if (loading && totalCount === 0) {
    return (
      <main className="wrap narrow courier" id="page">
        <h1>Кабинет курьера</h1>
        <p role="status">Загрузка доставок…</p>
      </main>
    );
  }

  if (error && totalCount === 0) {
    return (
      <main className="wrap narrow courier" id="page">
        <h1>Кабинет курьера</h1>
        <section className="panel">
          <p role="alert" className="error">
            {error}
          </p>
          <button className="outline" onClick={load}>
            Повторить
          </button>
        </section>
      </main>
    );
  }

  return (
    <main className="wrap narrow courier" id="page">
      <h1>Кабинет курьера</h1>
      <p className="subtitle">
        Доступные заказы, активные доставки и история.
      </p>
      <div id="filters" role="group" aria-label="Доставки">
        {sections.map((section) => (
          <button
            key={section.key}
            className="filter"
            aria-pressed={status === section.key}
            onClick={() => show(section.key)}
          >
            {section.label} · {orders[section.key].length}
          </button>
        ))}
      </div>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <div role="status">
        {notice && <p className="notice">{notice}</p>}
      </div>
      {!visible.length && !loading && <p className="panel">{current.empty}</p>}
      {visible.map((order) => {
        const address = order.deliveryAddress;
        const destination = address
          ? addressLine(address)
          : 'Адрес уточняется';
        const details = addressDetails(address);
        const items = order.items ?? [];
        return (
          <article
            className="panel order"
            key={order.id}
            aria-label={`Заказ №${order.orderNumber}`}
          >
            <div className="actions">
              <h3>Заказ №{order.orderNumber}</h3>
              <span className="badge">{current.badge}</span>
            </div>
            <dl className="delivery-route">
              <div>
                <dt>Ресторан · {order.restaurant?.name ?? 'Ресторан'}</dt>
                <dd>
                  {order.restaurant?.address ?? 'Адрес ресторана уточняется'}
                </dd>
              </div>
              <div>
                <dt>Адрес доставки</dt>
                <dd>{destination}</dd>
                {status === 'delivering' && details && <small>{details}</small>}
              </div>
            </dl>
            <details>
              <summary>Состав заказа · {money(order.total)}</summary>
              {items.map((item) => (
                <div key={item.id} className="cart-row">
                  <span>
                    {item.dishName ?? `Блюдо #${item.dishId}`} × {item.quantity}
                  </span>
                  <strong>{money(item.priceAtOrder * item.quantity)}</strong>
                </div>
              ))}
            </details>
            {status === 'available' && (
              <button
                className="primary wide"
                disabled={actionId === order.id}
                onClick={() => accept(order)}
              >
                {actionId === order.id ? 'Принимаем…' : 'Взять заказ'}
              </button>
            )}
            {status === 'delivering' &&
              (confirmId === order.id ? (
                <>
                  <p>Передали заказ №{order.orderNumber} получателю?</p>
                  <div className="actions confirm">
                    <button
                      className="outline"
                      disabled={actionId === order.id}
                      onClick={() => setConfirmId(null)}
                    >
                      Отмена
                    </button>
                    <button
                      className="primary wide"
                      disabled={actionId === order.id}
                      onClick={() => deliver(order)}
                    >
                      {actionId === order.id ? 'Завершаем…' : 'Да, доставлен'}
                    </button>
                  </div>
                </>
              ) : (
                <button
                  className="primary wide"
                  disabled={actionId === order.id}
                  onClick={() => setConfirmId(order.id)}
                >
                  Завершить доставку
                </button>
              ))}
          </article>
        );
      })}
    </main>
  );
}
