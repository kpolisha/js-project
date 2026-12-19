import { useState } from 'react';
import { Link } from 'react-router-dom';
import { dishPath, money, photo } from '../dishes';
import type { Cart } from '../cart';
import { Quantity } from '../shared';

function EmptyCart() {
  return (
    <section className="panel">
      <p>Корзина пока пуста</p>
      <Link className="primary wide" to="/">Перейти в меню</Link>
    </section>
  );
}

export function CartPage({ cart }: { cart: Cart }) {
  return (
    <main id="page" className="wrap narrow">
      <h1>Корзина</h1>
      {cart.items.length ? (
        <>
          <div className="panel rows">
            {cart.items.map(({ dish, quantity }) => (
              <div className="line" key={dish.id}>
                <img src={photo(dish)} alt="" />
                <div>
                  <Link to={dishPath(dish)}><strong>{dish.title}</strong></Link>
                  <small>{money(dish.price)} за порцию</small>
                </div>
                <Quantity
                  name={dish.title}
                  value={quantity}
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
            ))}
          </div>
          <section className="panel">
            <div className="total">Итого <span>{money(cart.estimatedSubtotal)}</span></div>
            <Link className="primary wide" to="/checkout">Оформить заказ →</Link>
          </section>
        </>
      ) : (
        <EmptyCart />
      )}
    </main>
  );
}

export function Checkout({ cart }: { cart: Cart }) {
  const [payment, setPayment] = useState<'card' | 'cash'>('card');

  return (
    <main id="page" className="wrap narrow">
      <Link className="back" to="/cart">← В корзину</Link>
      <h1>Оформление заказа</h1>
      {cart.count === 0 ? (
        <EmptyCart />
      ) : (
        <section className="panel">
          <div className="notice">
            Войдите или зарегистрируйтесь, чтобы оформить заказ.
            <Link className="back" to="/login?next=checkout">Войти или зарегистрироваться →</Link>
          </div>
          <label className="field">
            Адрес доставки
            <input autoComplete="street-address" placeholder="ул. Ленина, 10, кв. 8" />
          </label>
          <label className="field">
            Комментарий для курьера
            <textarea placeholder="Например, код домофона" />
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
          <div className="total">Итого <span>{money(cart.estimatedSubtotal)}</span></div>
          <button className="primary wide" disabled>
            {payment === 'card' ? 'Оплатить ' + money(cart.estimatedSubtotal) : 'Подтвердить заказ'}
          </button>
        </section>
      )}
    </main>
  );
}