import { useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { useAppStore } from '../store/appStore';
import { formatDate, roleLabels, statusLabels, translateLabel } from '../utils/format';

const navSections = [
  {
    title: 'Навигация',
    items: [
      { to: '/admin/dashboard', label: 'Главная', icon: 'grid', roles: ['super_admin', 'admin', 'moderator', 'manager'] },
      { to: '/admin/users', label: 'Пользователи', icon: 'users', roles: ['super_admin', 'admin'] },
      { to: '/admin/requests', label: 'Заявки', icon: 'stack', roles: ['super_admin', 'admin', 'moderator', 'manager', 'employee'] },
      { to: '/admin/docs', label: 'Документация', icon: 'info', roles: ['super_admin', 'admin', 'moderator', 'manager', 'employee'] },
      { to: '/admin/uploads', label: 'Загрузка файла', icon: 'upload', roles: ['super_admin', 'admin', 'moderator', 'manager', 'employee'] },
      { to: '/admin/logs', label: 'Журнал', icon: 'pulse', roles: ['super_admin', 'admin', 'moderator', 'manager'] },
    ],
  },
  {
    title: 'Служебное',
    items: [{ to: '/admin/requests', label: 'Мои заявки', icon: 'shield', roles: ['employee'] }],
  },
];

const routeMeta = {
  '/admin/dashboard': {
    title: 'Рабочая панель',
    crumb: 'Обзор',
    subtitle: 'Премиальная рабочая среда для контроля пользователей, заявок и системной активности.',
  },
  '/admin/users': {
    title: 'Пользователи',
    crumb: 'Управление доступом',
    subtitle: 'Контроль ролей, статусов, активности и административных действий по пользователям.',
  },
  '/admin/requests': {
    title: 'Заявки',
    crumb: 'Операционный поток',
    subtitle: 'Единое пространство для обработки заявок, контроля статусов и истории изменений.',
  },
  '/admin/docs': {
    title: 'Документация',
    crumb: 'Материалы проекта',
    subtitle: 'Краткий обзор продукта, ролей, сценариев и ключевых материалов по FinFlow.',
  },
  '/admin/uploads': {
    title: 'Загрузка файла',
    crumb: 'Файлы и анализ',
    subtitle: 'Зона загрузки документов для последующей проверки, анализа и привязки к заявкам.',
  },
  '/admin/logs': {
    title: 'Журнал',
    crumb: 'Системная активность',
    subtitle: 'Аудит действий, событий системы и прозрачность работы команды.',
  },
};

const READ_NOTIFICATIONS_KEY = 'finflow-read-notifications-v1';

function readReadNotifications(userId) {
  try {
    const payload = JSON.parse(window.localStorage.getItem(READ_NOTIFICATIONS_KEY) ?? '{}');
    return new Set(payload[userId] ?? []);
  } catch {
    return new Set();
  }
}

function writeReadNotifications(userId, ids) {
  try {
    const payload = JSON.parse(window.localStorage.getItem(READ_NOTIFICATIONS_KEY) ?? '{}');
    payload[userId] = [...ids];
    window.localStorage.setItem(READ_NOTIFICATIONS_KEY, JSON.stringify(payload));
  } catch {
    // ignore localStorage errors
  }
}

function buildNotifications(data) {
  if (!data) return [];

  const requestNotifications = (data.recentRequests ?? []).map((item) => ({
    id: `request-${item.id}`,
    tone: item.status === 'rejected' ? 'danger' : item.status === 'approved' ? 'success' : 'info',
    title: item.title,
    description: `${translateLabel(statusLabels, item.status)} · ${item.user?.fullName || item.id}`,
    date: item.updatedAt || item.createdAt,
    to: `/admin/requests/${item.id}`,
    kind: 'request',
  }));

  const actionNotifications = (data.recentActions ?? []).map((item) => ({
    id: `action-${item.id}`,
    tone: 'info',
    title: item.description,
    description: item.actorName || 'Система',
    date: item.createdAt,
    to: '/admin/logs',
    kind: 'activity',
  }));

  return [...requestNotifications, ...actionNotifications]
    .sort((left, right) => new Date(right.date).getTime() - new Date(left.date).getTime())
    .slice(0, 8);
}

function Icon({ name }) {
  const paths = {
    grid: (
      <>
        <rect x="3.5" y="3.5" width="7" height="7" rx="2" />
        <rect x="13.5" y="3.5" width="7" height="7" rx="2" />
        <rect x="3.5" y="13.5" width="7" height="7" rx="2" />
        <rect x="13.5" y="13.5" width="7" height="7" rx="2" />
      </>
    ),
    users: (
      <>
        <path d="M8.5 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z" />
        <path d="M15.5 10a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z" />
        <path d="M3.5 19.5c.8-2.7 3.2-4.2 5.7-4.2s4.9 1.5 5.8 4.2" />
        <path d="M14.5 15.8c1.8.2 3.6 1.2 4.3 3.7" />
      </>
    ),
    stack: (
      <>
        <path d="M4 7.5 12 4l8 3.5-8 3.5-8-3.5Z" />
        <path d="M4 12.5 12 16l8-3.5" />
        <path d="M4 16.5 12 20l8-3.5" />
      </>
    ),
    pulse: <path d="M3 13h4l2-4 3 9 3-6h6" />,
    upload: (
      <>
        <path d="M12 16V5" />
        <path d="m7.5 9.5 4.5-4.5 4.5 4.5" />
        <path d="M4 18.5h16" />
      </>
    ),
    shield: <path d="M12 3.5 19 6v5.2c0 4.4-2.5 7.5-7 9.3-4.5-1.8-7-4.9-7-9.3V6l7-2.5Z" />,
    search: (
      <>
        <circle cx="11" cy="11" r="5.5" />
        <path d="m16 16 4.5 4.5" />
      </>
    ),
    bell: (
      <>
        <path d="M12 4.5a4.5 4.5 0 0 0-4.5 4.5v2.3c0 .8-.2 1.6-.7 2.3L5.5 16h13l-1.3-2.4c-.5-.7-.7-1.5-.7-2.3V9A4.5 4.5 0 0 0 12 4.5Z" />
        <path d="M9.5 18a2.5 2.5 0 0 0 5 0" />
      </>
    ),
    moon: <path d="M17.5 14.5a6.8 6.8 0 0 1-8-8 7.8 7.8 0 1 0 8 8Z" />,
    sun: (
      <>
        <circle cx="12" cy="12" r="4.5" />
        <path d="M12 2.5v3M12 18.5v3M21.5 12h-3M5.5 12h-3M18.7 5.3l-2 2M7.3 16.7l-2 2M18.7 18.7l-2-2M7.3 7.3l-2-2" />
      </>
    ),
    spark: <path d="m12 3 1.7 4.8L18.5 9l-4.8 1.3L12 15l-1.7-4.7L5.5 9l4.8-1.2L12 3Z" />,
    chevron: <path d="m9 6 6 6-6 6" />,
    check: <path d="m5 12 4 4 10-10" />,
    info: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 10v5" />
        <path d="M12 7h.01" />
      </>
    ),
  };

  return (
    <svg className="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      {paths[name]}
    </svg>
  );
}

function NotificationItem({ item, unread, onSelect }) {
  return (
    <button className={`notification-item ${unread ? 'unread' : ''}`} onClick={() => onSelect(item)} type="button">
      <span className={`notification-item-icon tone-${item.tone}`}>
        <Icon name={item.kind === 'request' ? 'stack' : 'info'} />
      </span>
      <span className="notification-item-copy">
        <strong>{item.title}</strong>
        <small>{item.description}</small>
      </span>
      <span className="notification-item-side">
        <time>{formatDate(item.date)}</time>
        {unread ? <span className="notification-badge">Новое</span> : null}
      </span>
    </button>
  );
}

export function AdminLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notificationData, setNotificationData] = useState(null);
  const [notificationError, setNotificationError] = useState('');
  const [readIds, setReadIds] = useState(() => new Set());
  const notificationRef = useRef(null);

  const session = useAppStore((state) => state.session);
  const setSession = useAppStore((state) => state.setSession);
  const theme = useAppStore((state) => state.theme);
  const toggleTheme = useAppStore((state) => state.toggleTheme);
  const pushToast = useAppStore((state) => state.pushToast);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    setReadIds(readReadNotifications(session.user.id));
  }, [session.user.id]);

  useEffect(() => {
    let cancelled = false;

    api(`/api/dashboard?actorId=${session.user.id}`)
      .then((payload) => {
        if (cancelled) return;
        setNotificationData(payload);
        setNotificationError('');
      })
      .catch((currentError) => {
        if (cancelled) return;
        setNotificationError(currentError.message);
      });

    return () => {
      cancelled = true;
    };
  }, [session.user.id, location.pathname]);

  useEffect(() => {
    function handleClickOutside(event) {
      if (!notificationRef.current?.contains(event.target)) {
        setNotificationsOpen(false);
      }
    }

    if (notificationsOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [notificationsOpen]);

  const metaEntry =
    Object.entries(routeMeta).find(([route]) => location.pathname.startsWith(route))?.[1] ??
    routeMeta['/admin/dashboard'];

  const notifications = useMemo(() => buildNotifications(notificationData), [notificationData]);
  const unreadCount = notifications.filter((item) => !readIds.has(item.id)).length;

  function updateReadIds(next) {
    setReadIds(next);
    writeReadNotifications(session.user.id, next);
  }

  function markAllAsRead() {
    const next = new Set(notifications.map((item) => item.id));
    updateReadIds(next);
    pushToast({
      tone: 'success',
      title: 'Уведомления отмечены',
      description: 'Все уведомления помечены как просмотренные.',
    });
  }

  function handleNotificationSelect(item) {
    const next = new Set(readIds);
    next.add(item.id);
    updateReadIds(next);
    setNotificationsOpen(false);
    navigate(item.to);
  }

  return (
    <div className={`admin-shell-v2 ${collapsed ? 'sidebar-collapsed' : ''}`} data-theme={theme}>
      <aside className="admin-sidebar">
        <div className="sidebar-top">
          <button className="brand-lockup" onClick={() => navigate('/admin/dashboard')} type="button">
            <span className="brand-mark">
              <Icon name="spark" />
            </span>
            {!collapsed ? (
              <span className="brand-copy">
                <strong>FinFlow</strong>
                <small>Control Suite</small>
              </span>
            ) : null}
          </button>

          <button className="icon-shell" onClick={() => setCollapsed((value) => !value)} type="button">
            <Icon name="chevron" />
          </button>
        </div>

        <div className="sidebar-profile">
          <div className="sidebar-avatar">{session.user.avatar || session.user.fullName.slice(0, 2).toUpperCase()}</div>
          {!collapsed ? (
            <div className="sidebar-profile-copy">
              <strong>{session.user.fullName}</strong>
              <span>{roleLabels[session.user.role] ?? session.user.roleLabel}</span>
            </div>
          ) : null}
        </div>

        <div className="sidebar-sections">
          {navSections.map((section) => {
            const items = section.items.filter((item) => item.roles.includes(session.user.role));
            if (!items.length) return null;

            return (
              <section key={section.title} className="nav-section">
                {!collapsed ? <p className="nav-section-label">{section.title}</p> : null}
                <nav className="nav-list">
                  {items.map((item) => (
                    <NavLink key={item.to + item.label} className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')} to={item.to}>
                      <span className="nav-link-icon">
                        <Icon name={item.icon} />
                      </span>
                      {!collapsed ? <span>{item.label}</span> : null}
                    </NavLink>
                  ))}
                </nav>
              </section>
            );
          })}
        </div>

        <div className="sidebar-bottom">
          {!collapsed ? (
            <>
              <div className="sidebar-footnote">
                <span>Сессия активна</span>
                <strong>{session.user.email}</strong>
              </div>

              <div className="sidebar-support">
                <p className="sidebar-support-title">О FinFlow</p>
                <small>Платформа для прозрачного согласования расходов и контроля внутренних заявок.</small>
                <a className="sidebar-support-link" href="mailto:support@finflow.app">
                  support@finflow.app
                </a>
                <a className="sidebar-support-link" href="tel:+77001234567">
                  +7 700 123 45 67
                </a>
                <div className="sidebar-socials">
                  <a className="sidebar-social-chip" href="https://t.me/finflow_app" rel="noreferrer" target="_blank">
                    Telegram
                  </a>
                  <a className="sidebar-social-chip" href="https://instagram.com/finflow_app" rel="noreferrer" target="_blank">
                    Instagram
                  </a>
                </div>
              </div>
            </>
          ) : null}
          <button className="ghost-button full-width quiet-button" onClick={() => setSession(null)} type="button">
            {!collapsed ? 'Выйти' : '↗'}
          </button>
        </div>
      </aside>

      <div className="admin-stage">
        <header className="admin-topbar">
          <div className="topbar-meta">
            <div className="breadcrumb-row">
              <span>FinFlow</span>
              <span>/</span>
              <span>{metaEntry.crumb}</span>
            </div>
            <div>
              <h1 className="page-title">{metaEntry.title}</h1>
              <p className="page-subtitle">{metaEntry.subtitle}</p>
            </div>
          </div>

          <div className="topbar-tools">
            <label className="search-shell">
              <Icon name="search" />
              <input placeholder="Поиск по панели" type="search" />
            </label>

            <div className="toolbar-actions">
              <button className="icon-shell" onClick={toggleTheme} title="Сменить тему" type="button">
                <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
              </button>

              <div ref={notificationRef} className="notification-wrap">
                <button
                  className={`icon-shell notification-shell ${notificationsOpen ? 'active' : ''}`}
                  onClick={() => setNotificationsOpen((value) => !value)}
                  title="Уведомления"
                  type="button"
                >
                  <Icon name="bell" />
                  {unreadCount > 0 ? <span className="notification-dot" /> : null}
                </button>

                {notificationsOpen ? (
                  <div className="notification-panel">
                    <div className="notification-panel-head">
                      <div>
                        <strong>Уведомления</strong>
                        <small>{unreadCount > 0 ? `${unreadCount} новых` : 'Все просмотрено'}</small>
                      </div>
                      <button className="quiet-button" onClick={markAllAsRead} type="button">
                        <Icon name="check" />
                        <span>Прочитать все</span>
                      </button>
                    </div>

                    {notificationError ? (
                      <div className="notification-empty">
                        <strong>Не удалось загрузить уведомления</strong>
                        <small>{notificationError}</small>
                      </div>
                    ) : notifications.length ? (
                      <div className="notification-list">
                        {notifications.map((item) => (
                          <NotificationItem
                            key={item.id}
                            item={item}
                            onSelect={handleNotificationSelect}
                            unread={!readIds.has(item.id)}
                          />
                        ))}
                      </div>
                    ) : (
                      <div className="notification-empty">
                        <strong>Пока пусто</strong>
                        <small>Новые системные события и заявки появятся здесь.</small>
                      </div>
                    )}
                  </div>
                ) : null}
              </div>

              <button className="profile-shell" onClick={() => navigate('/admin/profile')} type="button">
                <span className="profile-shell-copy">
                  <strong>{session.user.fullName}</strong>
                  <small>{roleLabels[session.user.role] ?? session.user.roleLabel}</small>
                </span>
                <span className="profile-shell-avatar">{session.user.avatar || session.user.fullName.slice(0, 2).toUpperCase()}</span>
              </button>
            </div>
          </div>
        </header>

        <main className="admin-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
