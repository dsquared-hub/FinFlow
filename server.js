import { createHash, randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const PORT = 3001;
const DB_PATH = join(process.cwd(), 'data', 'finflow.sqlite');
const ROLES = ['super_admin', 'admin', 'moderator', 'manager', 'employee'];
const ROLE_LABELS = { super_admin: 'Суперадмин', admin: 'Администратор', moderator: 'Модератор', manager: 'Менеджер', employee: 'Сотрудник' };
const STATUSES = ['new', 'in_review', 'approved', 'rejected', 'completed', 'cancelled'];
const PRIORITIES = ['low', 'medium', 'high', 'critical'];

if (!existsSync(dirname(DB_PATH))) mkdirSync(dirname(DB_PATH), { recursive: true });
const db = new DatabaseSync(DB_PATH);

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  login TEXT NOT NULL UNIQUE,
  password TEXT NOT NULL,
  first_name TEXT DEFAULT '',
  last_name TEXT DEFAULT '',
  email TEXT DEFAULT '',
  phone TEXT DEFAULT '',
  avatar TEXT DEFAULT '',
  role TEXT NOT NULL DEFAULT 'employee',
  status TEXT NOT NULL DEFAULT 'active',
  department TEXT DEFAULT '',
  created_at TEXT DEFAULT '',
  last_login TEXT DEFAULT '',
  last_activity TEXT DEFAULT '',
  is_blocked INTEGER NOT NULL DEFAULT 0,
  notes TEXT DEFAULT ''
);
CREATE TABLE IF NOT EXISTS requests (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'Expense',
  title TEXT NOT NULL,
  summary TEXT DEFAULT '',
  description TEXT DEFAULT '',
  category TEXT DEFAULT 'Общее',
  amount REAL NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'new',
  priority TEXT NOT NULL DEFAULT 'medium',
  assigned_admin_id TEXT DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  archived INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS request_history (
  id TEXT PRIMARY KEY,
  request_id TEXT NOT NULL,
  event_type TEXT NOT NULL,
  actor_id TEXT DEFAULT '',
  actor_name TEXT DEFAULT '',
  old_value TEXT DEFAULT '',
  new_value TEXT DEFAULT '',
  description TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS activity_logs (
  id TEXT PRIMARY KEY,
  actor_id TEXT DEFAULT '',
  actor_name TEXT DEFAULT '',
  action_type TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT DEFAULT '',
  description TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS admin_notes (
  id TEXT PRIMARY KEY,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  author_id TEXT DEFAULT '',
  author_name TEXT DEFAULT '',
  text TEXT NOT NULL,
  created_at TEXT NOT NULL
);
`);

function ensureColumn(tableName, columnName, definition) {
  const columns = db.prepare(`PRAGMA table_info(${tableName})`).all();
  if (!columns.some((item) => item.name === columnName)) db.exec(`ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${definition}`);
}

[
  ['users', 'first_name', "TEXT DEFAULT ''"],
  ['users', 'last_name', "TEXT DEFAULT ''"],
  ['users', 'name', "TEXT DEFAULT ''"],
  ['users', 'email', "TEXT DEFAULT ''"],
  ['users', 'phone', "TEXT DEFAULT ''"],
  ['users', 'avatar', "TEXT DEFAULT ''"],
  ['users', 'status', "TEXT NOT NULL DEFAULT 'active'"],
  ['users', 'created_at', "TEXT DEFAULT ''"],
  ['users', 'last_login', "TEXT DEFAULT ''"],
  ['users', 'last_activity', "TEXT DEFAULT ''"],
  ['users', 'is_blocked', 'INTEGER NOT NULL DEFAULT 0'],
  ['users', 'notes', "TEXT DEFAULT ''"],
  ['requests', 'user_id', "TEXT DEFAULT ''"],
  ['requests', 'created_by', "TEXT DEFAULT ''"],
  ['requests', 'rejection_reason', "TEXT DEFAULT ''"],
  ['requests', 'type', "TEXT NOT NULL DEFAULT 'Expense'"],
  ['requests', 'summary', "TEXT DEFAULT ''"],
  ['requests', 'description', "TEXT DEFAULT ''"],
  ['requests', 'priority', "TEXT NOT NULL DEFAULT 'medium'"],
  ['requests', 'assigned_admin_id', "TEXT DEFAULT ''"],
  ['requests', 'updated_at', "TEXT DEFAULT ''"],
  ['requests', 'archived', 'INTEGER NOT NULL DEFAULT 0'],
  ['request_history', 'event_type', "TEXT NOT NULL DEFAULT 'edited'"],
  ['request_history', 'text', "TEXT DEFAULT ''"],
  ['request_history', 'actor_id', "TEXT DEFAULT ''"],
  ['request_history', 'actor_name', "TEXT DEFAULT ''"],
  ['request_history', 'old_value', "TEXT DEFAULT ''"],
  ['request_history', 'new_value', "TEXT DEFAULT ''"],
  ['request_history', 'description', "TEXT NOT NULL DEFAULT ''"],
].forEach(([tableName, columnName, definition]) => ensureColumn(tableName, columnName, definition));

const stamp = () => new Date().toISOString();
const hash = (value) => createHash('sha256').update(String(value)).digest('hex');
const tokenOf = (user) => Buffer.from(JSON.stringify({ id: user.id, role: user.role })).toString('base64url');
const row = (sql, ...params) => db.prepare(sql).get(...params);
const rows = (sql, ...params) => db.prepare(sql).all(...params);
const run = (sql, ...params) => db.prepare(sql).run(...params);
const ok = (res, code, payload) => {
  res.writeHead(code, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS',
  });
  res.end(JSON.stringify(payload));
};

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', () => {
      try { resolve(body ? JSON.parse(body) : {}); } catch (error) { reject(error); }
    });
    req.on('error', reject);
  });
}

function actorFrom(url, body) {
  const id = body?.actorId || url.searchParams.get('actorId') || '';
  return id ? row('SELECT * FROM users WHERE id = ?', id) : null;
}

function userName(user) {
  return `${user?.first_name ?? ''} ${user?.last_name ?? ''}`.trim() || user?.login || 'Пользователь';
}

function userDto(user) {
  if (!user) return null;
  return {
    id: user.id,
    login: user.login,
    firstName: user.first_name,
    lastName: user.last_name,
    fullName: userName(user),
    email: user.email,
    phone: user.phone,
    avatar: user.avatar,
    role: user.role,
    roleLabel: ROLE_LABELS[user.role] ?? user.role,
    status: user.status,
    department: user.department,
    createdAt: user.created_at,
    lastLogin: user.last_login,
    lastActivity: user.last_activity,
    isBlocked: Boolean(user.is_blocked),
    notes: user.notes,
  };
}

function requestDto(item) {
  const owner = userDto(row('SELECT * FROM users WHERE id = ?', item.user_id));
  const assignee = item.assigned_admin_id ? userDto(row('SELECT * FROM users WHERE id = ?', item.assigned_admin_id)) : null;
  return {
    id: item.id,
    userId: item.user_id,
    user: owner,
    type: item.type,
    title: item.title,
    summary: item.summary,
    description: item.description,
    category: item.category,
    amount: Number(item.amount),
    status: item.status,
    priority: item.priority,
    assignedAdminId: item.assigned_admin_id,
    assignedAdmin: assignee,
    createdAt: item.created_at,
    updatedAt: item.updated_at,
    archived: Boolean(item.archived),
  };
}

function logAction(actor, actionType, entityType, entityId, description) {
  run('INSERT INTO activity_logs (id, actor_id, actor_name, action_type, entity_type, entity_id, description, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    randomUUID(), actor?.id ?? '', userName(actor), actionType, entityType, entityId, description, stamp());
}

function addHistory(requestId, eventType, actor, description, oldValue = '', newValue = '') {
  run('INSERT INTO request_history (id, request_id, text, event_type, actor_id, actor_name, old_value, new_value, description, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    randomUUID(), requestId, description, eventType, actor?.id ?? '', userName(actor), oldValue, newValue, description, stamp());
}

function addNote(entityType, entityId, actor, text) {
  run('INSERT INTO admin_notes (id, entity_type, entity_id, author_id, author_name, text, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    randomUUID(), entityType, entityId, actor?.id ?? '', userName(actor), text, stamp());
}

function perms(role) {
  return {
    manageUsers: role === 'super_admin' || role === 'admin',
    manageLogs: role === 'super_admin' || role === 'admin',
    manageAllRequests: role === 'super_admin' || role === 'admin' || role === 'moderator',
  };
}

function canSeeUser(actor, target) {
  if (!actor || actor.is_blocked || !target) return false;
  if (perms(actor.role).manageUsers) return true;
  return actor.id === target.id;
}

function canSeeRequest(actor, item) {
  if (!actor || actor.is_blocked) return false;
  if (perms(actor.role).manageAllRequests) return true;
  if (actor.role === 'manager') return item.assigned_admin_id === actor.id;
  return actor.role === 'employee' ? item.user_id === actor.id : false;
}

function canEditRequest(actor, item) {
  if (!actor || actor.is_blocked) return false;
  if (perms(actor.role).manageAllRequests) return true;
  return actor.role === 'manager' ? item.assigned_admin_id === actor.id : false;
}

function seed() {
  const baseUsers = [
    ['super-admin', 'super', 'super', 'Елена', 'Ковалева', 'super@finflow.app', '+7 999 111 22 33', 'ЕК', 'super_admin', 'active', 'Platform', 'Полный доступ'],
    ['admin-main', 'admin', 'admin', 'Мария', 'Соколова', 'admin@finflow.app', '+7 999 444 55 66', 'МС', 'admin', 'active', 'Operations', 'Управление системой'],
    ['moderator-nina', 'nina', '1234', 'Нина', 'Чен', 'nina@finflow.app', '+7 999 777 88 99', 'НЧ', 'moderator', 'active', 'Compliance', 'Первая линия проверки'],
    ['manager-irina', 'irina', '1234', 'Ирина', 'Волкова', 'irina@finflow.app', '+7 999 333 22 11', 'ИВ', 'manager', 'active', 'Finance', 'Только назначенные заявки'],
    ['employee-ava', 'ava', '1234', 'Ава', 'Патель', 'ava@finflow.app', '+7 999 123 45 67', 'АП', 'employee', 'active', 'Sales', ''],
    ['employee-mason', 'mason', '1234', 'Мейсон', 'Ли', 'mason@finflow.app', '+7 999 765 43 21', 'МЛ', 'employee', 'blocked', 'Operations', 'Аккаунт заблокирован для демо'],
  ];
  const createdAt = '2026-03-26T08:00:00.000Z';
  for (const item of baseUsers) {
    run(
      `INSERT INTO users (id, login, password, first_name, last_name, name, email, phone, avatar, role, status, department, created_at, last_login, last_activity, is_blocked, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(login) DO UPDATE SET password=excluded.password,first_name=excluded.first_name,last_name=excluded.last_name,name=excluded.name,email=excluded.email,phone=excluded.phone,avatar=excluded.avatar,role=excluded.role,status=excluded.status,department=excluded.department,is_blocked=excluded.is_blocked,notes=excluded.notes`,
      item[0], item[1], hash(item[2]), item[3], item[4], `${item[3]} ${item[4]}`, item[5], item[6], item[7], item[8], item[9], item[10], createdAt, createdAt, createdAt, item[9] === 'blocked' ? 1 : 0, item[11],
    );
  }
  if (row('SELECT COUNT(*) AS count FROM requests').count > 0) return;
  const baseRequests = [
    ['REQ-1001', 'employee-ava', 'Travel', 'Такси до клиента', 'Компенсация поездки', 'Такси от офиса до клиента', 'Транспорт', 42, 'new', 'medium', 'manager-irina', '2026-03-26T09:00:00.000Z', '2026-03-26T09:00:00.000Z'],
    ['REQ-1002', 'employee-mason', 'Office', 'Закупка офисных расходников', 'Бумага и канцелярия', 'Нужно пополнить запас', 'Офис', 128, 'approved', 'high', 'manager-irina', '2026-03-25T11:30:00.000Z', '2026-03-25T12:05:00.000Z'],
    ['REQ-1003', 'employee-ava', 'Food', 'Обед с партнером', 'Деловая встреча', 'Обсуждение условий договора', 'Питание', 76, 'rejected', 'medium', 'moderator-nina', '2026-03-24T14:15:00.000Z', '2026-03-24T15:10:00.000Z'],
    ['REQ-1004', 'employee-ava', 'Travel', 'Авиабилет на конференцию', 'Участие в мероприятии', 'Перелет и проживание', 'Транспорт', 340, 'in_review', 'critical', 'moderator-nina', '2026-03-23T08:45:00.000Z', '2026-03-26T10:00:00.000Z'],
  ];
  for (const item of baseRequests) {
    const owner = row('SELECT * FROM users WHERE id = ?', item[1]);
    run('INSERT INTO requests (id, user_id, created_by, rejection_reason, type, title, summary, description, category, amount, status, priority, assigned_admin_id, created_at, updated_at, archived) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)', item[0], item[1], userName(owner), '', item[2], item[3], item[4], item[5], item[6], item[7], item[8], item[9], item[10], item[11], item[12]);
  }
}

seed();

function normalizeData() {
  const legacyRequests = rows('SELECT id, user_id, created_by, updated_at, type, priority, status FROM requests');
  for (const item of legacyRequests) {
    let userId = item.user_id || '';
    if (!userId && item.created_by) {
      const owner = row("SELECT id FROM users WHERE name = ? OR first_name || ' ' || last_name = ?", item.created_by, item.created_by);
      userId = owner?.id ?? '';
    }
    run(
      'UPDATE requests SET user_id = ?, updated_at = ?, type = ?, priority = ?, status = ? WHERE id = ?',
      userId,
      item.updated_at || row('SELECT created_at FROM requests WHERE id = ?', item.id).created_at,
      item.type || 'Expense',
      item.priority || 'medium',
      item.status === 'pending' ? 'new' : item.status,
      item.id,
    );
  }

  const assignedRequests = rows('SELECT id, assigned_admin_id, status FROM requests');
  const defaultModeratorId = row("SELECT id FROM users WHERE role = 'moderator' ORDER BY created_at ASC LIMIT 1")?.id ?? '';
  const defaultManagerId = row("SELECT id FROM users WHERE role = 'manager' ORDER BY created_at ASC LIMIT 1")?.id ?? '';
  for (const item of assignedRequests) {
    if (item.assigned_admin_id) continue;
    const assignedAdminId =
      item.status === 'rejected' || item.status === 'in_review'
        ? defaultModeratorId
        : defaultManagerId;
    run('UPDATE requests SET assigned_admin_id = ? WHERE id = ?', assignedAdminId, item.id);
  }

  const legacyHistory = rows('SELECT id, text, description, event_type FROM request_history');
  for (const item of legacyHistory) {
    run(
      'UPDATE request_history SET description = ?, text = ?, event_type = ? WHERE id = ?',
      item.description || item.text || 'Изменение заявки',
      item.text || item.description || 'Изменение заявки',
      item.event_type || 'edited',
      item.id,
    );
  }
}

normalizeData();

function userDetails(target) {
  return {
    ...userDto(target),
    notes: rows('SELECT id, author_id AS authorId, author_name AS authorName, text, created_at AS createdAt FROM admin_notes WHERE entity_type = ? AND entity_id = ? ORDER BY created_at DESC', 'user', target.id),
    activity: rows('SELECT id, actor_id AS actorId, actor_name AS actorName, action_type AS actionType, entity_type AS entityType, entity_id AS entityId, description, created_at AS createdAt FROM activity_logs WHERE actor_id = ? OR (entity_type = ? AND entity_id = ?) ORDER BY created_at DESC LIMIT 20', target.id, 'user', target.id),
    requests: rows('SELECT * FROM requests WHERE user_id = ? ORDER BY updated_at DESC', target.id).map(requestDto),
  };
}

function requestDetails(item) {
  return {
    ...requestDto(item),
    timeline: rows('SELECT id, event_type AS eventType, actor_id AS actorId, actor_name AS actorName, old_value AS oldValue, new_value AS newValue, description, created_at AS createdAt FROM request_history WHERE request_id = ? ORDER BY created_at DESC', item.id),
    comments: rows('SELECT id, author_id AS authorId, author_name AS authorName, text, created_at AS createdAt FROM admin_notes WHERE entity_type = ? AND entity_id = ? ORDER BY created_at DESC', 'request', item.id),
  };
}

function dashboard(actor) {
  const users = rows('SELECT * FROM users ORDER BY created_at DESC').map(userDto);
  const visible = rows('SELECT * FROM requests ORDER BY updated_at DESC').filter((item) => canSeeRequest(actor, item));
  const statusCounts = Object.fromEntries(STATUSES.map((status) => [status, visible.filter((item) => item.status === status).length]));
  return {
    stats: {
      totalUsers: users.length,
      activeUsers: users.filter((item) => item.status === 'active' && !item.isBlocked).length,
      blockedUsers: users.filter((item) => item.isBlocked || item.status === 'blocked').length,
      totalRequests: visible.length,
      newRequests: visible.filter((item) => item.status === 'new').length,
      statusCounts,
    },
    recentActions: rows('SELECT id, actor_id AS actorId, actor_name AS actorName, action_type AS actionType, entity_type AS entityType, entity_id AS entityId, description, created_at AS createdAt FROM activity_logs ORDER BY created_at DESC LIMIT 8'),
    recentRequests: visible.slice(0, 6).map(requestDto),
    quickActions: [
      { id: 'requests', label: 'Все заявки', route: '/admin/requests' },
      { id: 'users', label: 'Пользователи', route: '/admin/users' },
      { id: 'logs', label: 'Журнал', route: '/admin/logs' },
    ],
  };
}

function listUsers(url) {
  const search = (url.searchParams.get('search') || '').toLowerCase();
  const role = url.searchParams.get('role') || '';
  const status = url.searchParams.get('status') || '';
  const page = Math.max(1, Number(url.searchParams.get('page') || '1'));
  const pageSize = Math.max(1, Number(url.searchParams.get('pageSize') || '10'));
  const sortBy = url.searchParams.get('sortBy') || 'createdAt';
  const sortDir = url.searchParams.get('sortDir') || 'desc';
  let items = rows('SELECT * FROM users').map(userDto);
  if (search) items = items.filter((item) => `${item.fullName} ${item.email} ${item.phone} ${item.login}`.toLowerCase().includes(search));
  if (role) items = items.filter((item) => item.role === role);
  if (status) items = items.filter((item) => item.status === status);
  const field = sortBy === 'fullName' ? 'fullName' : sortBy === 'lastActivity' ? 'lastActivity' : sortBy === 'role' ? 'role' : 'createdAt';
  items.sort((a, b) => {
    const left = a[field] || '';
    const right = b[field] || '';
    if (left === right) return 0;
    return sortDir === 'asc' ? (left > right ? 1 : -1) : (left < right ? 1 : -1);
  });
  return { items: items.slice((page - 1) * pageSize, page * pageSize), total: items.length, page, pageSize };
}

function listRequests(actor, url) {
  const search = (url.searchParams.get('search') || '').toLowerCase();
  const status = url.searchParams.get('status') || '';
  const priority = url.searchParams.get('priority') || '';
  const type = url.searchParams.get('type') || '';
  const userId = url.searchParams.get('userId') || '';
  const page = Math.max(1, Number(url.searchParams.get('page') || '1'));
  const pageSize = Math.max(1, Number(url.searchParams.get('pageSize') || '10'));
  const sortBy = url.searchParams.get('sortBy') || 'updatedAt';
  const sortDir = url.searchParams.get('sortDir') || 'desc';
  let items = rows('SELECT * FROM requests').filter((item) => canSeeRequest(actor, item)).map(requestDto);
  if (search) items = items.filter((item) => `${item.id} ${item.title} ${item.summary} ${item.user?.fullName ?? ''}`.toLowerCase().includes(search));
  if (status) items = items.filter((item) => item.status === status);
  if (priority) items = items.filter((item) => item.priority === priority);
  if (type) items = items.filter((item) => item.type === type);
  if (userId) items = items.filter((item) => item.userId === userId);
  const field = sortBy === 'createdAt' ? 'createdAt' : sortBy === 'title' ? 'title' : 'updatedAt';
  items.sort((a, b) => {
    const left = a[field] || '';
    const right = b[field] || '';
    if (left === right) return 0;
    return sortDir === 'asc' ? (left > right ? 1 : -1) : (left < right ? 1 : -1);
  });
  return { items: items.slice((page - 1) * pageSize, page * pageSize), total: items.length, page, pageSize };
}

function pickDefaultAssignee() {
  const manager = row('SELECT id FROM users WHERE role = ? AND status = ? LIMIT 1', 'manager', 'active');
  if (manager?.id) return manager.id;
  const moderator = row('SELECT id FROM users WHERE role = ? AND status = ? LIMIT 1', 'moderator', 'active');
  return moderator?.id || '';
}

const server = createServer(async (req, res) => {
  if (req.method === 'OPTIONS') return ok(res, 200, { ok: true });
  const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
  try {
    if (req.method === 'POST' && url.pathname === '/api/auth/login') {
      const body = await parseBody(req);
      const user = row('SELECT * FROM users WHERE login = ?', String(body.login || '').trim().toLowerCase());
      if (!user || user.password !== hash(body.password || '')) return ok(res, 401, { message: 'Неверный логин или пароль.' });
      if (user.is_blocked || user.status === 'blocked') return ok(res, 403, { message: 'Аккаунт заблокирован.' });
      run('UPDATE users SET last_login = ?, last_activity = ?, name = ? WHERE id = ?', stamp(), stamp(), userName(user), user.id);
      logAction(user, 'login', 'auth', user.id, 'Пользователь вошел в систему.');
      return ok(res, 200, { token: tokenOf(user), user: userDto(row('SELECT * FROM users WHERE id = ?', user.id)), permissions: perms(user.role) });
    }

    if (req.method === 'POST' && url.pathname === '/api/auth/register') {
      const body = await parseBody(req);
      const login = String(body.login || '').trim().toLowerCase();
      const email = String(body.email || '').trim().toLowerCase();
      const firstName = String(body.firstName || '').trim();
      const lastName = String(body.lastName || '').trim();
      const password = String(body.password || '');

      if (!login || !email || !firstName || !lastName || password.length < 4) {
        return ok(res, 400, { message: 'Заполните все обязательные поля.' });
      }

      if (row('SELECT id FROM users WHERE login = ?', login)) {
        return ok(res, 400, { message: 'Такой логин уже существует.' });
      }

      if (row('SELECT id FROM users WHERE email = ?', email)) {
        return ok(res, 400, { message: 'Такой email уже используется.' });
      }

      const id = randomUUID();
      const createdAt = stamp();

      run(
        'INSERT INTO users (id, login, password, first_name, last_name, name, email, phone, avatar, role, status, department, created_at, last_login, last_activity, is_blocked, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        id,
        login,
        hash(password),
        firstName,
        lastName,
        `${firstName} ${lastName}`.trim(),
        email,
        String(body.phone || '').trim(),
        `${firstName[0] || ''}${lastName[0] || ''}`.toUpperCase(),
        'employee',
        'active',
        String(body.department || 'New team').trim(),
        createdAt,
        '',
        createdAt,
        0,
        '',
      );

      const user = row('SELECT * FROM users WHERE id = ?', id);
      logAction(user, 'register', 'auth', id, 'Пользователь зарегистрировался в системе.');
      return ok(res, 201, { token: tokenOf(user), user: userDto(user), permissions: perms(user.role) });
    }

    if (req.method === 'GET' && url.pathname === '/api/meta') {
      return ok(res, 200, { roles: ROLES.map((value) => ({ value, label: ROLE_LABELS[value] })), requestStatuses: STATUSES, requestPriorities: PRIORITIES });
    }

    if (req.method === 'GET' && url.pathname === '/api/dashboard') {
      const actor = actorFrom(url, null);
      if (!actor) return ok(res, 403, { message: 'Сессия не найдена.' });
      return ok(res, 200, dashboard(actor));
    }

    if (req.method === 'GET' && url.pathname === '/api/users') {
      const actor = actorFrom(url, null);
      if (!actor || !perms(actor.role).manageUsers) return ok(res, 403, { message: 'Недостаточно прав.' });
      return ok(res, 200, listUsers(url));
    }

    if (req.method === 'POST' && url.pathname === '/api/users') {
      const body = await parseBody(req);
      const actor = actorFrom(url, body);
      if (!actor || !perms(actor.role).manageUsers) return ok(res, 403, { message: 'Недостаточно прав.' });
      const login = String(body.login || '').trim().toLowerCase();
      if (!login || !body.firstName || !body.lastName || !body.email || !body.password) return ok(res, 400, { message: 'Заполните обязательные поля.' });
      if (row('SELECT id FROM users WHERE login = ?', login)) return ok(res, 400, { message: 'Такой логин уже существует.' });
      const id = randomUUID();
      run('INSERT INTO users (id, login, password, first_name, last_name, name, email, phone, avatar, role, status, department, created_at, last_login, last_activity, is_blocked, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        id, login, hash(body.password), body.firstName, body.lastName, `${body.firstName} ${body.lastName}`, String(body.email).toLowerCase(), body.phone || '', `${body.firstName[0] || ''}${body.lastName[0] || ''}`.toUpperCase(), ROLES.includes(body.role) ? body.role : 'employee', body.status || 'active', body.department || '', stamp(), '', stamp(), body.status === 'blocked' ? 1 : 0, body.notes || '');
      logAction(actor, 'user_created', 'user', id, `Создан пользователь ${body.firstName} ${body.lastName}.`);
      return ok(res, 201, { ok: true, user: userDto(row('SELECT * FROM users WHERE id = ?', id)) });
    }

    if (req.method === 'GET' && url.pathname.startsWith('/api/users/')) {
      const actor = actorFrom(url, null);
      const id = url.pathname.split('/')[3];
      const target = row('SELECT * FROM users WHERE id = ?', id);
      if (!target) return ok(res, 404, { message: 'Пользователь не найден.' });
      if (!canSeeUser(actor, target)) return ok(res, 403, { message: 'Недостаточно прав.' });
      return ok(res, 200, userDetails(target));
    }

    if (req.method === 'PATCH' && url.pathname.startsWith('/api/users/')) {
      const body = await parseBody(req);
      const actor = actorFrom(url, body);
      if (!actor || !perms(actor.role).manageUsers) return ok(res, 403, { message: 'Недостаточно прав.' });
      const id = url.pathname.split('/')[3];
      const target = row('SELECT * FROM users WHERE id = ?', id);
      if (!target) return ok(res, 404, { message: 'Пользователь не найден.' });
      const nextFirstName = body.firstName ?? target.first_name;
      const nextLastName = body.lastName ?? target.last_name;
      run('UPDATE users SET first_name = ?, last_name = ?, name = ?, email = ?, phone = ?, role = ?, status = ?, department = ?, notes = ?, is_blocked = ? WHERE id = ?',
        nextFirstName, nextLastName, `${nextFirstName} ${nextLastName}`.trim(), body.email ?? target.email, body.phone ?? target.phone,
        ROLES.includes(body.role) ? body.role : target.role, body.status ?? target.status, body.department ?? target.department, body.notes ?? target.notes,
        typeof body.isBlocked === 'boolean' ? Number(body.isBlocked) : target.is_blocked, id);
      if (body.adminNote) addNote('user', id, actor, body.adminNote);
      logAction(actor, 'user_updated', 'user', id, `Обновлен пользователь ${userName(target)}.`);
      return ok(res, 200, { ok: true, user: userDto(row('SELECT * FROM users WHERE id = ?', id)) });
    }

    if (req.method === 'POST' && url.pathname.endsWith('/reset-password')) {
      const body = await parseBody(req);
      const actor = actorFrom(url, body);
      if (!actor || !perms(actor.role).manageUsers) return ok(res, 403, { message: 'Недостаточно прав.' });
      const id = url.pathname.split('/')[3];
      const target = row('SELECT * FROM users WHERE id = ?', id);
      if (!target) return ok(res, 404, { message: 'Пользователь не найден.' });
      const password = String(body.password || 'Temp1234');
      run('UPDATE users SET password = ? WHERE id = ?', hash(password), id);
      logAction(actor, 'password_reset', 'user', id, `Сброшен пароль пользователя ${userName(target)}.`);
      return ok(res, 200, { ok: true, password });
    }

    if (req.method === 'DELETE' && url.pathname.startsWith('/api/users/')) {
      const body = await parseBody(req).catch(() => ({}));
      const actor = actorFrom(url, body);
      if (!actor || !perms(actor.role).manageUsers) return ok(res, 403, { message: 'Недостаточно прав.' });
      const id = url.pathname.split('/')[3];
      const target = row('SELECT * FROM users WHERE id = ?', id);
      if (!target) return ok(res, 404, { message: 'Пользователь не найден.' });
      if (actor.id === id) return ok(res, 400, { message: 'Нельзя удалить собственный аккаунт.' });
      run('DELETE FROM users WHERE id = ?', id);
      logAction(actor, 'user_deleted', 'user', id, `Удален пользователь ${userName(target)}.`);
      return ok(res, 200, { ok: true });
    }

    if (req.method === 'GET' && url.pathname === '/api/requests') {
      const actor = actorFrom(url, null);
      if (!actor) return ok(res, 403, { message: 'Сессия не найдена.' });
      return ok(res, 200, listRequests(actor, url));
    }

    if (req.method === 'POST' && url.pathname === '/api/requests') {
      const body = await parseBody(req);
      const actor = actorFrom(url, body);
      if (!actor) return ok(res, 403, { message: 'Сессия не найдена.' });
      if (actor.role !== 'employee') return ok(res, 403, { message: 'Создание заявок доступно только сотруднику.' });

      const title = String(body.title || '').trim();
      if (!title) return ok(res, 400, { message: 'Введите название заявки.' });

      const amount = Number(body.amount || 0);
      if (!Number.isFinite(amount) || amount <= 0) return ok(res, 400, { message: 'Введите корректную сумму.' });

      const type = ['Expense', 'Travel', 'Office', 'Food', 'Software'].includes(body.type) ? body.type : 'Expense';
      const priority = PRIORITIES.includes(body.priority) ? body.priority : 'medium';
      const categories = {
        Expense: 'Общее',
        Travel: 'Транспорт',
        Office: 'Офис',
        Food: 'Питание',
        Software: 'ПО',
      };

      const id = `REQ-${String(Date.now()).slice(-6)}`;
      const createdAt = stamp();
      const assignedAdminId = pickDefaultAssignee();

      run(
        'INSERT INTO requests (id, user_id, created_by, rejection_reason, type, title, summary, description, category, amount, status, priority, assigned_admin_id, created_at, updated_at, archived) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)',
        id,
        actor.id,
        userName(actor),
        '',
        type,
        title,
        String(body.summary || '').trim(),
        String(body.description || '').trim(),
        categories[type] || 'Общее',
        amount,
        'new',
        priority,
        assignedAdminId,
        createdAt,
        createdAt,
      );

      addHistory(id, 'created', actor, 'Заявка создана сотрудником.', '', 'new');
      logAction(actor, 'request_created', 'request', id, `Создана заявка ${id}.`);

      return ok(res, 201, { ok: true, request: requestDetails(row('SELECT * FROM requests WHERE id = ?', id)) });
    }

    if (req.method === 'GET' && url.pathname.startsWith('/api/requests/')) {
      const actor = actorFrom(url, null);
      const id = url.pathname.split('/')[3];
      const item = row('SELECT * FROM requests WHERE id = ?', id);
      if (!item) return ok(res, 404, { message: 'Заявка не найдена.' });
      if (!canSeeRequest(actor, item)) return ok(res, 403, { message: 'Недостаточно прав.' });
      return ok(res, 200, requestDetails(item));
    }

    if (req.method === 'PATCH' && url.pathname.startsWith('/api/requests/')) {
      const body = await parseBody(req);
      const actor = actorFrom(url, body);
      const id = url.pathname.split('/')[3];
      const item = row('SELECT * FROM requests WHERE id = ?', id);
      if (!item) return ok(res, 404, { message: 'Заявка не найдена.' });
      if (!canEditRequest(actor, item)) return ok(res, 403, { message: 'Недостаточно прав.' });
      const nextStatus = STATUSES.includes(body.status) ? body.status : item.status;
      const nextPriority = PRIORITIES.includes(body.priority) ? body.priority : item.priority;
      const nextAssigned = typeof body.assignedAdminId === 'string' ? body.assignedAdminId : item.assigned_admin_id;
      run('UPDATE requests SET title = ?, summary = ?, description = ?, status = ?, priority = ?, assigned_admin_id = ?, updated_at = ?, archived = ?, rejection_reason = ? WHERE id = ?',
        body.title ?? item.title, body.summary ?? item.summary, body.description ?? item.description, nextStatus, nextPriority, nextAssigned, stamp(), body.archived ? 1 : item.archived, body.comment ?? item.rejection_reason ?? '', id);
      if (item.status !== nextStatus) addHistory(id, 'status_changed', actor, `Статус изменен с ${item.status} на ${nextStatus}.`, item.status, nextStatus);
      if (item.assigned_admin_id !== nextAssigned) addHistory(id, 'assigned', actor, 'Изменен ответственный по заявке.', item.assigned_admin_id, nextAssigned);
      if (body.comment) {
        addNote('request', id, actor, body.comment);
        addHistory(id, 'comment_added', actor, 'Добавлен комментарий администратора.');
      }
      if (body.title || body.summary || body.description || body.priority) addHistory(id, 'edited', actor, 'Обновлены детали заявки.');
      logAction(actor, 'request_updated', 'request', id, `Обновлена заявка ${id}.`);
      return ok(res, 200, { ok: true, request: requestDetails(row('SELECT * FROM requests WHERE id = ?', id)) });
    }

    if (req.method === 'GET' && url.pathname === '/api/logs') {
      const actor = actorFrom(url, null);
      if (!actor || (!perms(actor.role).manageLogs && actor.role !== 'manager' && actor.role !== 'moderator')) return ok(res, 403, { message: 'Недостаточно прав.' });
      const search = (url.searchParams.get('search') || '').toLowerCase();
      const actionType = url.searchParams.get('actionType') || '';
      const entityType = url.searchParams.get('entityType') || '';
      const page = Math.max(1, Number(url.searchParams.get('page') || '1'));
      const pageSize = Math.max(1, Number(url.searchParams.get('pageSize') || '10'));
      let items = rows('SELECT id, actor_id AS actorId, actor_name AS actorName, action_type AS actionType, entity_type AS entityType, entity_id AS entityId, description, created_at AS createdAt FROM activity_logs ORDER BY created_at DESC');
      if (search) items = items.filter((item) => `${item.actorName} ${item.actionType} ${item.entityType} ${item.description}`.toLowerCase().includes(search));
      if (actionType) items = items.filter((item) => item.actionType === actionType);
      if (entityType) items = items.filter((item) => item.entityType === entityType);
      return ok(res, 200, { items: items.slice((page - 1) * pageSize, page * pageSize), total: items.length, page, pageSize });
    }

    return ok(res, 404, { message: 'Маршрут не найден.' });
  } catch (error) {
    return ok(res, 500, { message: error.message || 'Внутренняя ошибка сервера.' });
  }
});

server.listen(PORT, () => {
  console.log(`FinFlow API listening on http://127.0.0.1:${PORT}`);
});
