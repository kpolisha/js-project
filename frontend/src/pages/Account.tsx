import { useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';

export function Auth({register = false}: {register?: boolean}) {
  const {search} = useLocation();
  const [message, setMessage] = useState('');
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const phone = String(data.get('phone')).replace(/[\s()-]/g,'');
    if (!/^(\+7|8)\d{10}$/.test(phone)) {
      setMessage('Введите номер в формате +7 (900) 000-00-00');
      return;
    }
    setMessage(register ? 'Регистрация станет доступна после подключения сервера.' : 'Вход станет доступен после подключения сервера.');
  }
  return <main className="wrap auth-page" id="page"><form className="panel auth" onSubmit={submit} onChange={() => setMessage('')}>
    <h1>{register ? 'Регистрация' : 'Вход в аккаунт'}</h1>
    <div className="tabs"><Link className={!register ? 'selected' : ''} to={'/login' + search}>Вход</Link>
      <Link className={register ? 'selected' : ''} to={'/register' + search}>Регистрация</Link></div>
    {register && <label className="field">ФИО<input name="name" autoComplete="name" required maxLength={100} /></label>}
    <label className="field">Номер телефона<input type="tel" name="phone" placeholder="+7 (___) ___-__-__" autoComplete="tel" required /></label>
    {register && <label className="field">Дата рождения<input type="date" name="birth" autoComplete="bday" max={new Date().toLocaleDateString('sv-SE')} required /></label>}
    <button className="primary wide">{register ? 'Зарегистрироваться' : 'Продолжить'}</button>
    <p className="hint" role="status">{message}</p>
    {!register && <Link className="outline wide" to="/admin">Кабинет администратора · демо</Link>}
    {!register && <Link className="outline wide" to="/courier">Кабинет курьера · демо</Link>}
    {search === '?next=checkout' && <Link className="back" to="/checkout">← К заказу</Link>}
  </form></main>;
}

export function Account({history = false}: {history?: boolean}) {
  return <main id="page" className="wrap narrow">
    {history && <Link className="back" to="/account">← В личный кабинет</Link>}
    <h1>{history ? 'История заказов' : 'Личный кабинет'}</h1>
    <section className="panel"><p>Войдите, чтобы увидеть свои заказы.</p>
      <Link className="outline" to="/login">Войти</Link></section>
    {!history && <Link className="outline" to="/account/orders">История заказов →</Link>}
  </main>;
}
