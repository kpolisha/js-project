import { Link, Route, Routes, NavLink, useLocation, useParams } from 'react-router-dom';
import { useEffect } from 'react';
import { Icon } from './shared';
import { Menu, Dish } from './pages/Menu';
import { CartPage, Checkout } from './pages/Order';
import { Account, Auth } from './pages/Account';
import { Admin } from './pages/Admin';
import { Courier } from './pages/Courier';
import { dishes, dishPath } from './dishes';
import { useCart, type Cart } from './cart';

function MissingPage() {
  return <main className="wrap"><h1>Страница не найдена</h1><Link to="/">Перейти в меню →</Link></main>;
}
function DishRoute({cart}: {cart: Cart}) {
  const {slug} = useParams();
  const dish = dishes.find(d => dishPath(d) === '/menu/' + slug);
  return dish ? <Dish key={dish.id} dish={dish} cart={cart} /> : <MissingPage />;
}
export function App() {
  const cart = useCart();
  return <><Header count={cart.count} /><Routes>
    <Route path="/" element={<Menu cart={cart} />} />
    <Route path="/menu/:slug" element={<DishRoute cart={cart} />} />
    <Route path="/cart" element={<CartPage cart={cart} />} />
    <Route path="/checkout" element={<Checkout cart={cart} />} />
    <Route path="/login" element={<Auth key="login" />} />
    <Route path="/register" element={<Auth key="register" register />} />
    <Route path="/account" element={<Account />} />
    <Route path="/admin" element={<Admin />} />
    <Route path="/courier" element={<Courier />} />
    <Route path="/account/orders" element={<Account history />} />
    <Route path="*" element={<MissingPage />} />
  </Routes><Footer /></>;
}

function Header({count}: {count: number}) {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return <header><div className="wrap bar">
    <Link className="brand" to="/"><span className="brand-icon"><Icon name="cutlery" /></span>На обед</Link>
    <nav aria-label="Основная навигация">
      {pathname === '/admin' || pathname === '/courier' ? <>
        <NavLink to={pathname}><Icon name="user" />{pathname === '/admin' ? 'Администратор' : 'Курьер'}</NavLink>
        <Link to="/">К меню →</Link>
      </> : <>
      <NavLink to="/" className={pathname === '/' || pathname.startsWith('/menu/') ? 'active' : ''}>Меню</NavLink>
      <NavLink to="/login" className={['/login','/register'].includes(pathname) ? 'active' : ''}><Icon name="user" />Войти</NavLink>
      <NavLink to="/cart" className={['/cart','/checkout'].includes(pathname) ? 'active' : ''}><Icon name="cart" />Корзина {count > 0 && <span id="count">{count}</span>}</NavLink>
      </>}
    </nav>
  </div></header>;
}
function Footer() {
  return <footer><div className="wrap bar"><span>Ежедневно, 10:00–22:00</span><a href="tel:+70000000000"><Icon name="phone" />+7 (000) 000-00-00</a></div></footer>;
}
