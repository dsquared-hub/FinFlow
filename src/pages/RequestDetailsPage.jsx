import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Timeline } from '../components/admin/Timeline';
import { api } from '../services/api';
import { useAppStore } from '../store/appStore';
import { formatDate, formatMoney, priorityLabels, statusLabels, translateLabel, typeLabels } from '../utils/format';

export function RequestDetailsPage() {
  const { requestId } = useParams();
  const session = useAppStore((state) => state.session);
  const pushToast = useAppStore((state) => state.pushToast);
  const [item, setItem] = useState(null);
  const [error, setError] = useState('');
  const [comment, setComment] = useState('');
  const [saving, setSaving] = useState(false);

  async function load() {
    const payload = await api(`/api/requests/${requestId}?actorId=${session.user.id}`);
    setItem(payload);
  }

  useEffect(() => {
    load().catch((currentError) => setError(currentError.message));
  }, [requestId, session.user.id]);

  async function handleCommentSubmit(event) {
    event.preventDefault();
    if (!comment.trim()) return;

    setSaving(true);
    try {
      await api(`/api/requests/${requestId}`, {
        method: 'PATCH',
        body: JSON.stringify({ actorId: session.user.id, comment: comment.trim() }),
      });
      setComment('');
      pushToast({ title: 'Комментарий добавлен', tone: 'success' });
      await load();
    } finally {
      setSaving(false);
    }
  }

  if (error) {
    return (
      <div className="empty-state">
        <h3>Ошибка</h3>
        <p>{error}</p>
      </div>
    );
  }

  if (!item) {
    return <div className="loading-card">Загрузка заявки...</div>;
  }

  return (
    <div className="page-stack">
      <section className="dashboard-grid-2">
        <article className="saas-card">
          <div className="section-head">
            <div>
              <p className="section-kicker">Детали заявки</p>
              <h3>{item.title}</h3>
            </div>
            <span className={`status-pill ${item.status}`}>{translateLabel(statusLabels, item.status)}</span>
          </div>

          <div className="detail-grid">
            <div>
              <span>ID</span>
              <strong>{item.id}</strong>
            </div>
            <div>
              <span>Пользователь</span>
              <strong>{item.user?.fullName}</strong>
            </div>
            <div>
              <span>Тип</span>
              <strong>{translateLabel(typeLabels, item.type)}</strong>
            </div>
            <div>
              <span>Приоритет</span>
              <strong>{translateLabel(priorityLabels, item.priority)}</strong>
            </div>
            <div>
              <span>Сумма</span>
              <strong>{formatMoney(item.amount)}</strong>
            </div>
            <div>
              <span>Ответственный</span>
              <strong>{item.assignedAdmin?.fullName || '—'}</strong>
            </div>
            <div>
              <span>Создана</span>
              <strong>{formatDate(item.createdAt)}</strong>
            </div>
            <div>
              <span>Обновлена</span>
              <strong>{formatDate(item.updatedAt)}</strong>
            </div>
          </div>

          <div className="content-block">
            <strong>Краткое описание</strong>
            <p>{item.summary || '—'}</p>
          </div>
          <div className="content-block">
            <strong>Полное описание</strong>
            <p>{item.description || '—'}</p>
          </div>
        </article>

        <article className="saas-card detail-side-card">
          <div className="section-head">
            <div>
              <p className="section-kicker">Комментарии</p>
              <h3>Комментарии и заметки</h3>
            </div>
          </div>

          <form className="comment-compose" onSubmit={handleCommentSubmit}>
            <textarea
              className="comment-textarea"
              onChange={(event) => setComment(event.target.value)}
              placeholder="Добавьте комментарий по заявке"
              rows="4"
              value={comment}
            />
            <button className="primary-button" disabled={saving || !comment.trim()} type="submit">
              {saving ? 'Сохранение...' : 'Добавить комментарий'}
            </button>
          </form>

          <div className="simple-list comment-list">
            {(item.comments || []).map((entry) => (
              <div key={entry.id} className="simple-list-item comment-card">
                <div>
                  <strong>{entry.text}</strong>
                  <p>{entry.authorName}</p>
                </div>
                <span>{formatDate(entry.createdAt)}</span>
              </div>
            ))}
            {!item.comments?.length ? (
              <div className="empty-state compact-empty muted-surface">
                <p>Комментариев пока нет.</p>
              </div>
            ) : null}
          </div>
        </article>
      </section>

      <section className="saas-card history-card">
        <div className="section-head">
          <div>
            <p className="section-kicker">История</p>
            <h3>История изменений</h3>
          </div>
        </div>
        <Timeline items={item.timeline || []} />
      </section>
    </div>
  );
}
