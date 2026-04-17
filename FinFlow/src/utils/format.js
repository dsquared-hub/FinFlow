export function formatDate(value) {
  if (!value) return '—';
  return new Intl.DateTimeFormat('ru-RU', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value));
}

export function formatMoney(value) {
  return new Intl.NumberFormat('ru-RU', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(Number(value || 0));
}

export function classNames(...items) {
  return items.filter(Boolean).join(' ');
}

export const roleLabels = {
  super_admin: 'Суперадмин',
  admin: 'Администратор',
  moderator: 'Модератор',
  manager: 'Менеджер',
  employee: 'Сотрудник',
};

export const statusLabels = {
  active: 'активен',
  inactive: 'неактивен',
  blocked: 'заблокирован',
  new: 'новая',
  in_review: 'на проверке',
  approved: 'одобрена',
  rejected: 'отклонена',
  completed: 'завершена',
  cancelled: 'отменена',
};

export const priorityLabels = {
  low: 'низкий',
  medium: 'средний',
  high: 'высокий',
  critical: 'критический',
};

export const typeLabels = {
  Expense: 'Расход',
  Travel: 'Поездка',
  Office: 'Офис',
  Food: 'Питание',
  Software: 'ПО',
};

export function translateLabel(map, value) {
  return map[value] ?? value;
}
