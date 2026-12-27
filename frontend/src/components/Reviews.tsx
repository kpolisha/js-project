import { useEffect, useState, type FormEvent } from 'react';
import { api, getErrorMessage, type RestaurantDto, type ReviewDto } from '../api';

export function Rating({ restaurant }: { restaurant: RestaurantDto }) {
  if (!restaurant.ratingCount) return <span className="hint">Пока без оценок</span>;
  return <span className="rating">
    ★ {restaurant.ratingAvg.toLocaleString('ru-RU', { minimumFractionDigits: 1 })} из 5 · Оценок {restaurant.ratingCount}
  </span>;
}

function Review({ review, onRemove }: { review: ReviewDto; onRemove?: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function remove() {
    if (!onRemove || busy || !window.confirm('Удалить отзыв?')) return;
    setBusy(true);
    try {
      await api.reviews.remove(review.id);
      onRemove();
    } catch (err) {
      setError(getErrorMessage(err));
      setBusy(false);
    }
  }

  return <div className="review">
    <div className="actions">
      <strong className="rating">★ {review.rating} из 5</strong>
      <small>{new Date(review.createdAt).toLocaleDateString('ru-RU')}</small>
      {onRemove && <button className="outline" disabled={busy} onClick={remove}>Удалить отзыв</button>}
    </div>
    {review.comment && <p>{review.comment}</p>}
    {error && <p role="alert" className="error">{error}</p>}
  </div>;
}

export function RestaurantReviews({ id, onRemove }: { id: string; onRemove?: () => void }) {
  const [reviews, setReviews] = useState<ReviewDto[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoading(true);
    setError('');
    api.reviews.byRestaurant(id)
      .then(rows => { if (active) setReviews(rows); })
      .catch(err => { if (active) setError(getErrorMessage(err)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [open, id]);

  return <div className="reviews">
    <button className="outline" aria-expanded={open} onClick={() => setOpen(!open)}>
      {open ? 'Скрыть отзывы' : 'Отзывы'}
    </button>
    {open && (loading ? <p role="status">Загрузка отзывов…</p>
      : error ? <p role="alert" className="error">{error}</p>
      : !reviews.length ? <p className="hint">Отзывов пока нет.</p>
      : reviews.map(review => <Review key={review.id} review={review}
          onRemove={onRemove && (() => {
            setReviews(rows => rows.filter(row => row.id !== review.id));
            onRemove();
          })} />))}
  </div>;
}

interface OrderReviewProps {
  orderId: string;
  review?: ReviewDto;
  onChange: (review?: ReviewDto) => void;
}

export function OrderReview({ orderId, review, onChange }: OrderReviewProps) {
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      const saved = await api.reviews.create({
        orderId,
        rating: Number(data.get('rating')),
        comment: String(data.get('comment') ?? '').trim() || undefined,
      });
      setEditing(false);
      onChange(saved);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  if (review) return <Review review={review} onRemove={() => onChange()} />;
  if (!editing) return <button className="outline wide" onClick={() => setEditing(true)}>Оценить ресторан</button>;

  return <form className="review" onSubmit={submit}>
    <fieldset disabled={busy}>
      <legend>Ваша оценка ресторана</legend>
      <div className="stars">
        {[1, 2, 3, 4, 5].map(value => <label key={value}>
          <input type="radio" name="rating" value={value} required />{value} ★
        </label>)}
      </div>
      <label className="field">Комментарий (необязательно)
        <textarea name="comment" maxLength={2000} />
      </label>
    </fieldset>
    {error && <p className="error" role="alert">{error}</p>}
    <div className="actions">
      <button type="button" className="outline" disabled={busy} onClick={() => { setEditing(false); setError(''); }}>Отмена</button>
      <button className="primary" disabled={busy}>{busy ? 'Отправляем…' : 'Отправить отзыв'}</button>
    </div>
  </form>;
}
