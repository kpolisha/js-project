import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  api,
  getErrorMessage,
  type OrderDto,
  type OrderQuoteDto,
  type DeliveryAddressDto,
} from '../api';
import { useAuth } from '../auth';
import { addressDetails, addressLine, dishImage, dishPath, money } from '../dishes';
import { portionLimit, type Cart } from '../cart';
import { Icon, Quantity } from '../shared';

function EmptyCart() {
  return (
    <section className="panel">
      <p>Корзина пока пуста</p>
      <Link className="primary wide" to="/">
        Перейти в меню
      </Link>
    </section>
  );
}

export function CartPage({ cart }: { cart: Cart }) {
  return (
    <main id="page" className="wrap narrow">
      <h1>Корзина</h1>
      <p className="subtitle">{cart.items[0]?.dish.restaurantName}</p>
      {cart.items.length ? (
        <>
          <div className="panel rows">
            {cart.items.map(({ dish, quantity }) => {
              const image = dishImage(dish);
              return (
                <div className="line" key={dish.id}>
                  {image ? (
                    <img src={image} alt="" />
                  ) : (
                    <div className="placeholder small">
                      <Icon name="cutlery" />
                    </div>
                  )}
                  <div>
                    <Link to={dishPath(dish)}>
                      <strong>{dish.title}</strong>
                    </Link>
                    <small>{money(dish.price)} за порцию</small>
                    {dish.stock !== undefined && <div className="stock">В наличии · {dish.stock} порц.</div>}
                  </div>
                  <Quantity
                    name={dish.title}
                    value={quantity}
                    max={portionLimit(dish)}
                    onChange={(delta) => cart.change(dish.id, delta)}
                  />
                  <b>{money(dish.price * quantity)}</b>
                  <button
                    data-remove
                    aria-label={'Удалить — ' + dish.title}
                    onClick={() => cart.change(dish.id, -quantity)}
                  >
                    ×
                  </button>
                </div>
              );
            })}
          </div>
          <section className="panel">
            <div className="total">
              Предварительно <span>{money(cart.estimatedSubtotal)}</span>
            </div>
            <p className="hint">
              Итоговая стоимость, скидка и доставка рассчитываются на сервере при
              оформлении.
            </p>
            <Link className="primary wide" to="/checkout">
              Оформить заказ →
            </Link>
          </section>
        </>
      ) : (
        <EmptyCart />
      )}
    </main>
  );
}

export function Checkout({ cart }: { cart: Cart }) {
  const { user } = useAuth();
  const [payment, setPayment] = useState<'card' | 'cash'>('card');
  const [address, setAddress] = useState('');
  const [addresses, setAddresses] = useState<DeliveryAddressDto[]>([]);
  const [addressId, setAddressId] = useState('');
  const [addressError, setAddressError] = useState(false);

  useEffect(() => {
    let active = true;
    api.addresses.list()
      .then(rows => { if (active) setAddresses(rows); })
      .catch(() => { if (active) setAddressError(true); });
    return () => { active = false; };
  }, []);
  const [comment, setComment] = useState('');
  const [promoCode, setPromoCode] = useState('');
  const [quote, setQuote] = useState<OrderQuoteDto | null>(null);
  const [quoteError, setQuoteError] = useState('');
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [created, setCreated] = useState<OrderDto | null>(null);

  const itemsKey = cart.items
    .map(({ dish, quantity }) => `${dish.id}:${quantity}`)
    .join(',');

  useEffect(() => {
    if (!itemsKey) {
      setQuote(null);
      setQuoteError('');
      setQuoteLoading(false);
      return;
    }

    let active = true;
    setQuote(null);
    setQuoteError('');
    setQuoteLoading(true);

    const timer = window.setTimeout(() => {
      const items = cart.items.map(({ dish, quantity }) => ({
        dishId: dish.id,
        quantity,
      }));
      api.orders
        .quote(items, promoCode.trim() || undefined)
        .then((result) => {
          if (active) setQuote(result);
        })
        .catch((err) => {
          if (active) {
            setQuote(null);
            setQuoteError(getErrorMessage(err));
          }
        })
        .finally(() => {
          if (active) setQuoteLoading(false);
        });
    }, 250);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
    // itemsKey полностью описывает состав корзины.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemsKey, promoCode]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || user.role !== 'client') return;
    if (!quote || quoteLoading || submitting) return;

    const trimmedAddress = address.trim();
    if (!addressId && !trimmedAddress) {
      setSubmitError('Укажите адрес доставки.');
      return;
    }

    setSubmitting(true);
    setSubmitError('');
    try {
      const order = await api.orders.create({
        items: cart.items.map(({ dish, quantity }) => ({
          dishId: dish.id,
          quantity,
        })),
        ...(addressId ? { deliveryAddressId: addressId } : { address: trimmedAddress }),
        comment: comment.trim() || undefined,
        payment,
        promoCode: promoCode.trim() || undefined,
      });
      cart.clear();
      setCreated(order);
    } catch (err) {
      setSubmitError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  if (created) {
    return (
      <main id="page" className="wrap narrow">
        <h1>Заказ оформлен</h1>
        <section className="panel">
          <p>
            Заказ №{created.orderNumber}{' '}
            {created.status === 'awaiting_payment'
              ? 'создан и ожидает оплаты.'
              : 'оплачен и передан в обработку.'}
          </p>
          {created.status === 'awaiting_payment' && (
            <p className="hint">
              Оплатить заказ наличными можно в истории заказов.
            </p>
          )}
          <Link className="primary wide" to="/account/orders">
            Перейти в историю заказов
          </Link>
          <Link className="outline wide" to="/">
            Вернуться в меню
          </Link>
        </section>
      </main>
    );
  }

  return (
    <main id="page" className="wrap narrow">
      <Link className="back" to="/cart">
        ← В корзину
      </Link>
      <h1>Оформление заказа</h1>
      {cart.count === 0 ? (
        <EmptyCart />
      ) : !user || user.role !== 'client' ? (
        <section className="panel">
          <div className="notice">
            Войдите или зарегистрируйтесь как клиент, чтобы оформить заказ.
            <Link className="back" to="/login?next=/checkout">
              Войти или зарегистрироваться →
            </Link>
          </div>
        </section>
      ) : (
        <form className="panel" onSubmit={submit}>
          {addressError && <p className="hint">Не удалось загрузить сохранённые адреса. Введите адрес вручную.</p>}
          {addresses.length > 0 && <label className="field">
            Сохранённые адреса
            <select value={addressId} onChange={event => setAddressId(event.target.value)}>
              <option value="">Ввести новый адрес</option>
              {addresses.map(row => <option key={row.id} value={row.id}>
                {[addressLine(row), addressDetails(row)].filter(Boolean).join(', ')}
              </option>)}
            </select>
          </label>}
          {!addressId && <label className="field">
            Адрес доставки
            <input
              autoComplete="street-address"
              placeholder="ул. Ленина, 10, кв. 8"
              required
              maxLength={1000}
              value={address}
              onChange={(event) => setAddress(event.target.value)}
            />
          </label>}
          <label className="field">
            Комментарий для курьера
            <textarea
              placeholder="Например, код домофона"
              maxLength={1000}
              value={comment}
              onChange={(event) => setComment(event.target.value)}
            />
          </label>
          <fieldset>
            <legend>Способ оплаты</legend>
            <label>
              <input
                type="radio"
                name="payment"
                checked={payment === 'card'}
                onChange={() => setPayment('card')}
              />{' '}
              Картой
            </label>
            <label>
              <input
                type="radio"
                name="payment"
                checked={payment === 'cash'}
                onChange={() => setPayment('cash')}
              />{' '}
              Наличными курьеру
            </label>
          </fieldset>
          <label className="field">
            Промокод
            <input
              placeholder="Например, SKIDKA10"
              maxLength={50}
              value={promoCode}
              onChange={(event) => setPromoCode(event.target.value)}
            />
          </label>

          <section className="totals" aria-label="Расчёт заказа">
            {quoteLoading && (
              <p role="status" className="hint">
                Расчёт стоимости…
              </p>
            )}
            {!quoteLoading && quoteError && (
              <p role="alert" className="error">
                {quoteError}
              </p>
            )}
            {!quoteLoading && !quoteError && quote && (
              <>
                <div className="summary-row">
                  <span>Сумма блюд</span>
                  <span>{money(quote.subtotal)}</span>
                </div>
                {quote.discount > 0 && (
                  <div className="summary-row">
                    <span>Скидка</span>
                    <span>−{money(quote.discount)}</span>
                  </div>
                )}
                <div className="summary-row">
                  <span>Доставка</span>
                  <span>
                    {quote.deliveryFee > 0
                      ? money(quote.deliveryFee)
                      : 'Бесплатно'}
                  </span>
                </div>
                <div className="total">
                  Итого <span>{money(quote.total)}</span>
                </div>
              </>
            )}
          </section>

          {submitError && (
            <p role="alert" className="error">
              {submitError}
            </p>
          )}
          <button
            className="primary wide"
            disabled={!quote || quoteLoading || submitting || (!addressId && !address.trim())}
          >
            {submitting
              ? 'Оформляем…'
              : payment === 'card'
                ? quote
                  ? 'Оплатить ' + money(quote.total)
                  : 'Оплатить заказ'
                : 'Подтвердить заказ'}
          </button>
        </form>
      )}
    </main>
  );
}
