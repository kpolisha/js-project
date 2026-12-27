import { useState } from 'react';
import { money } from '../dishes';
import type { OrderStatus } from '../contracts';
import { loadCourierProgress, saveCourierProgress } from '../storageAdapters';

const sections = [
  { status: 'accepted', label: 'Доступные', badge: 'Свободен', empty: 'Свободных заказов пока нет.' },
  { status: 'delivering', label: 'В пути', badge: 'В пути', empty: 'У вас пока нет активных доставок.' },
  { status: 'delivered', label: 'История', badge: 'Доставлен', empty: 'Здесь появятся выполненные доставки.' },
] as const;

type Status = Extract<OrderStatus, (typeof sections)[number]['status']>;

interface Delivery {
  id: number;
  restaurant: string;
  pickup: string;
  destination: string;
  details: string;
  items: { name: string; quantity: number; priceAtOrder: number }[];
  status: Status;
}

const demoOrders: Delivery[] = [
  {
    id: 1042,
    restaurant: 'На обед',
    pickup: 'ул. Садовая, 12',
    destination: 'ул. Лесная, 8',
    details: 'Подъезд 2, этаж 5, кв. 34',
    items: [
      { name: 'Классический бургер', quantity: 2, priceAtOrder: 390 },
      { name: 'Картофель фри', quantity: 1, priceAtOrder: 160 },
    ],
    status: 'accepted',
  },
  {
    id: 1043,
    restaurant: 'На обед',
    pickup: 'ул. Садовая, 12',
    destination: 'ул. Большая Грузинская, 23',
    details: 'Подъезд 1, этаж 3, кв. 12',
    items: [
      { name: 'Пепперони', quantity: 1, priceAtOrder: 590 },
      { name: 'Лимонад с мятой', quantity: 2, priceAtOrder: 180 },
    ],
    status: 'accepted',
  },
  {
    id: 1044,
    restaurant: 'На обед',
    pickup: 'ул. Садовая, 12',
    destination: 'ул. Тверская, 16',
    details: 'Подъезд 3, этаж 2, кв. 41',
    items: [
      { name: 'Цезарь с курицей', quantity: 1, priceAtOrder: 340 },
      { name: 'Чизкейк', quantity: 1, priceAtOrder: 260 },
    ],
    status: 'accepted',
  },
];

function loadDeliveries(): Delivery[] {
  const saved = loadCourierProgress();
  return demoOrders.map((order) => {
    const nextStatus = saved[order.id];
    return nextStatus === 'delivering' || nextStatus === 'delivered'
      ? { ...order, status: nextStatus }
      : order;
  });
}

export function Courier() {
  const [orders, setOrders] = useState<Delivery[]>(loadDeliveries);
  const [status, setStatus] = useState<Status>(() => {
    if (orders.some((order) => order.status === 'delivering')) return 'delivering';
    return orders.some((order) => order.status === 'accepted') ? 'accepted' : 'delivered';
  });
  const [confirmId, setConfirmId] = useState<number | null>(null);
  const [notice, setNotice] = useState('');
  const current = sections.find((section) => section.status === status)!;
  const visible = orders.filter((order) => order.status === status);

  function show(next: Status) {
    setStatus(next);
    setConfirmId(null);
    setNotice('');
  }

  function save(updated: Delivery[], next: Status, message: string) {
    setOrders(updated);
    setStatus(next);
    setConfirmId(null);
    const progress = Object.fromEntries(
      updated.map((order) => [order.id, order.status]),
    ) as Record<number, OrderStatus>;
    const saved = saveCourierProgress(progress);
    setNotice(
      saved ? message : `${message} Изменения видны до выхода из кабинета.`,
    );
  }

  function advance(order: Delivery) {
    if (order.status === 'delivered') return;
    const next: Status = order.status === 'accepted' ? 'delivering' : 'delivered';
    const updated = orders.map<Delivery>((item) =>
      item.id === order.id ? { ...item, status: next } : item,
    );
    const action = next === 'delivering' ? 'принят в доставку' : 'доставлен';
    save(updated, next, `Заказ №${order.id} ${action}.`);
  }

  return (
    <main className="wrap narrow courier" id="page">
      <h1>Кабинет курьера</h1>
      <p className="subtitle">Москва · Демозаказы сохраняются в этом браузере</p>
      <div id="filters" role="group" aria-label="Доставки">
        {sections.map((section) => (
          <button
            key={section.status}
            className="filter"
            aria-pressed={status === section.status}
            onClick={() => show(section.status)}
          >
            {section.label} · {orders.filter((order) => order.status === section.status).length}
          </button>
        ))}
      </div>
      <div role="status">{notice && <p className="notice">{notice}</p>}</div>
      {!visible.length && <p className="panel">{current.empty}</p>}
      {visible.map((order) => {
        const total = order.items.reduce(
          (sum, item) => sum + item.priceAtOrder * item.quantity,
          0,
        );
        return (
          <article className="panel order" key={order.id} aria-label={`Заказ №${order.id}`}>
            <div className="actions">
              <h3>Заказ №{order.id}</h3>
              <span className="badge">{current.badge}</span>
            </div>
            <dl className="delivery-route">
              <div>
                <dt>Ресторан · {order.restaurant}</dt>
                <dd>{order.pickup}</dd>
              </div>
              <div>
                <dt>Адрес доставки</dt>
                <dd>{order.destination}</dd>
                {status === 'delivering' && <small>{order.details}</small>}
              </div>
            </dl>
            <details>
              <summary>Состав заказа · {money(total)}</summary>
              {order.items.map((item) => (
                <div key={item.name} className="cart-row">
                  <span>
                    {item.name} × {item.quantity}
                  </span>
                  <strong>{money(item.priceAtOrder * item.quantity)}</strong>
                </div>
              ))}
            </details>
            {status === 'accepted' && (
              <button className="primary wide" onClick={() => advance(order)}>
                Взять заказ
              </button>
            )}
            {status === 'delivering' &&
              (confirmId === order.id ? (
                <>
                  <p>Передали заказ №{order.id} получателю?</p>
                  <div className="actions confirm">
                    <button className="outline" onClick={() => setConfirmId(null)}>
                      Отмена
                    </button>
                    <button className="primary wide" onClick={() => advance(order)}>
                      Да, доставлен
                    </button>
                  </div>
                </>
              ) : (
                <button className="primary wide" onClick={() => setConfirmId(order.id)}>
                  Завершить доставку
                </button>
              ))}
          </article>
        );
      })}
      {orders.every((order) => order.status === 'delivered') && (
        <button
          className="outline wide"
          onClick={() => save(demoOrders, 'accepted', 'Демозаказы восстановлены.')}
        >
          Начать демо заново
        </button>
      )}
    </main>
  );
}