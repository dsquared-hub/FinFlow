import { formatDate } from '../../utils/format';

export function Timeline({ items, emptyText = 'История пока пуста.' }) {
  if (!items?.length) {
    return (
      <div className="empty-state compact-empty muted-surface">
        <p>{emptyText}</p>
      </div>
    );
  }

  return (
    <div className="timeline">
      {items.map((item) => (
        <div key={item.id} className="timeline-item">
          <div className="timeline-dot" />
          <div className="timeline-content">
            <strong>{item.description}</strong>
            <p>
              {item.actorName || 'Система'} • {formatDate(item.createdAt)}
            </p>
            {item.oldValue || item.newValue ? (
              <span className="timeline-change">
                {item.oldValue || '—'} → {item.newValue || '—'}
              </span>
            ) : null}
          </div>
        </div>
      ))}
    </div>
  );
}
