import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../services/api';
import { useAppStore } from '../store/appStore';
import { formatDate, formatMoney, roleLabels, statusLabels, translateLabel } from '../utils/format';

export function UserDetailsPage() {
  const { userId } = useParams();
  const session = useAppStore((state) => state.session);
  const [user, setUser] = useState(null);
  const [error, setError] = useState('');
  const targetUserId = userId || session.user.id;

  useEffect(() => {
    api(`/api/users/${targetUserId}?actorId=${session.user.id}`)
      .then(setUser)
      .catch((currentError) => setError(currentError.message));
  }, [session.user.id, targetUserId]);

  const notes = useMemo(() => (Array.isArray(user?.notes) ? user.notes : []), [user]);
  const activity = useMemo(() => (Array.isArray(user?.activity) ? user.activity : []), [user]);
  const requests = useMemo(() => (Array.isArray(user?.requests) ? user.requests : []), [user]);

  if (error) {
    return (
      <div className="empty-state">
        <h3>Ошибка</h3>
        <p>{error}</p>
      </div>
    );
  }

  if (!user) {
    return <div className="loading-card">Загрузка профиля...</div>;
  }

  return (
    <div className="page-stack">
      <section className="dashboard-grid-2">
        <article className="saas-card">
          <div className="section-head">
            <div>
              <p className="section-kicker">Профиль</p>
              <h3>{user.fullName}</h3>
            </div>
          </div>
          <div className="detail-grid">
            <div><span>Логин</span><strong>{user.login}</strong></div>
            <div><span>Email</span><strong>{user.email}</strong></div>
            <div><span>Телефон</span><strong>{user.phone}</strong></div>
            <div><span>Роль</span><strong>{roleLabels[user.role] ?? user.roleLabel}</strong></div>
            <div><span>Статус</span><strong>{translateLabel(statusLabels, user.isBlocked ? 'blocked' : user.status)}</strong></div>
            <div><span>Отдел</span><strong>{user.department}</strong></div>
            <div><span>Регистрация</span><strong>{formatDate(user.createdAt)}</strong></div>
            <div><span>Последний вход</span><strong>{formatDate(user.lastLogin)}</strong></div>
          </div>
        </article>

        <article className="saas-card">
          <div className="section-head">
            <div>
              <p className="section-kicker">Заметки</p>
              <h3>Заметки пользователя</h3>
            </div>
          </div>
          <div className="simple-list notes-list">
            {notes.map((note) => (
              <div key={note.id} className="simple-list-item notes-item">
                <div>
                  <strong>{note.text}</strong>
                  <p>{note.authorName}</p>
                </div>
                <span>{formatDate(note.createdAt)}</span>
              </div>
            ))}
            {!notes.length ? (
              <div className="empty-state compact-empty notes-empty">
                <p>Заметок пока нет.</p>
              </div>
            ) : null}
          </div>
        </article>
      </section>

      <section className="dashboard-grid-2">
        <article className="saas-card">
          <div className="section-head">
            <div>
              <p className="section-kicker">Активность</p>
              <h3>История активности</h3>
            </div>
          </div>
          <div className="simple-list">
            {activity.map((item) => (
              <div key={item.id} className="simple-list-item">
                <div>
                  <strong>{item.description}</strong>
                  <p>{item.actionType}</p>
                </div>
                <span>{formatDate(item.createdAt)}</span>
              </div>
            ))}
            {!activity.length ? (
              <div className="empty-state compact-empty notes-empty">
                <p>Активность пока не зафиксирована.</p>
              </div>
            ) : null}
          </div>
        </article>

        <article className="saas-card">
          <div className="section-head">
            <div>
              <p className="section-kicker">Заявки</p>
              <h3>Заявки пользователя</h3>
            </div>
          </div>
          <div className="simple-list">
            {requests.map((item) => (
              <div key={item.id} className="simple-list-item">
                <div>
                  <strong>{item.title}</strong>
                  <p>{translateLabel(statusLabels, item.status)}</p>
                </div>
                <span>{formatMoney(item.amount)}</span>
              </div>
            ))}
            {!requests.length ? (
              <div className="empty-state compact-empty notes-empty">
                <p>У пользователя пока нет заявок.</p>
              </div>
            ) : null}
          </div>
        </article>
      </section>
    </div>
  );
}
