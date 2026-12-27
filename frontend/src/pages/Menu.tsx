import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { type Dish as MenuDish, dishes, dishPath, money, photo } from '../dishes';
import type { Cart } from '../cart';
import { Icon, Quantity } from '../shared';


const all = 'Все блюда';
const normalize = (text: string) => text.trim().toLocaleLowerCase('ru').replaceAll('ё', 'е');

export function Menu({cart}: {cart: Cart}) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState(all);
  const search = normalize(query);
  const visible = dishes.filter(dish => {
    const matchesCategory = category === all || dish.category === category;
    const matchesSearch = normalize(dish.title).includes(search);
    return matchesCategory && matchesSearch;
  });
  return <main className="wrap"><h1>Меню</h1><p className="subtitle">Выберите блюда для доставки</p>
    <label className="search"><span className="sr">Поиск по названию блюда</span>
      <input type="search" placeholder="Поиск по названию блюда" value={query} onChange={e => setQuery(e.target.value)} />
    </label>
    <div id="filters" role="group" aria-label="Категории блюд">
      <button className="filter" aria-pressed={category === all} onClick={() => setCategory(all)}>{all}</button>
      {dishes.map(d => <button key={d.id} className="filter" aria-pressed={category === d.category} onClick={() => setCategory(d.category)}><Icon name={d.id} />{d.category}</button>)}
    </div>
    {!visible.length && <div className="panel"><p role="status">Блюда не найдены</p><button className="outline" onClick={() => {setQuery(''); setCategory(all);}}>Сбросить поиск и фильтр</button></div>}
    <section id="menu" aria-label="Блюда меню">{visible.map(d => <article key={d.id} className="card">
      <Link to={dishPath(d)} tabIndex={-1} aria-hidden="true"><img src={photo(d)} alt="" /></Link>
      <div className="details"><h3><Link to={dishPath(d)}>{d.title}</Link></h3><p className="description">{d.description}</p>
        <div className="actions"><strong>{money(d.price)}</strong>
          {cart.quantities[d.id] ? <Quantity name={d.title} value={cart.quantities[d.id]} onChange={delta => cart.change(d.id, delta)} />
            : <button className="primary" onClick={() => cart.change(d.id, 1)}>В корзину</button>}
        </div></div></article>)}</section>
  </main>;
}

export function Dish({dish, cart}: {dish: MenuDish; cart: Cart}) {
  const [quantity, setQuantity] = useState(1);
  const navigate = useNavigate();
  function add() {
    cart.change(dish.id, quantity);
    navigate('/cart');
  }
  return <main className="wrap" id="page"><Link className="back" to="/">← Назад в меню</Link>
    <article className="dish"><img src={photo(dish)} alt={dish.title} /><div>
      <h1>{dish.title}</h1><p>{dish.description}</p><h2>{money(dish.price)}</h2>
      <div className="buy"><Quantity name={dish.title} value={quantity} min={1} onChange={delta => setQuantity(q => q + delta)} />
        <button className="primary" onClick={add}>В корзину · {money(quantity * dish.price)}</button></div>
    </div></article></main>;
}
