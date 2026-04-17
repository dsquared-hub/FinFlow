import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { useAppStore } from '../store/appStore';
import { roleLabels } from '../utils/format';

function getHomePath(role) {
  return role === 'employee' ? '/admin/requests' : '/admin/dashboard';
}

const accounts = [
  ['super', 'super', 'Суперадмин'],
  ['admin', 'admin', 'Администратор'],
  ['nina', '1234', 'Модератор'],
  ['irina', '1234', 'Менеджер'],
  ['ava', '1234', 'Сотрудник'],
];

export function LoginPage() {
  const navigate = useNavigate();
  const setSession = useAppStore((state) => state.setSession);
  const pushToast = useAppStore((state) => state.pushToast);

  const [mode, setMode] = useState('login');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [loginForm, setLoginForm] = useState({ login: 'admin', password: 'admin' });
  const [registerForm, setRegisterForm] = useState({
    firstName: '',
    lastName: '',
    login: '',
    email: '',
    phone: '',
    password: '',
  });

  async function handleLogin(event) {
    event.preventDefault();
    setLoading(true);
    setError('');

    try {
      const payload = await api('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify(loginForm),
      });

      setSession(payload);
      navigate(getHomePath(payload.user.role));
      pushToast({
        title: 'Вход выполнен',
        description: `Роль: ${roleLabels[payload.user.role] ?? payload.user.roleLabel}`,
        tone: 'success',
      });
    } catch (currentError) {
      setError(currentError.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleRegister(event) {
    event.preventDefault();
    setLoading(true);
    setError('');

    try {
      const payload = await api('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify(registerForm),
      });

      setSession(payload);
      navigate(getHomePath(payload.user.role));
      pushToast({
        title: 'Аккаунт создан',
        description: 'Регистрация выполнена успешно.',
        tone: 'success',
      });
    } catch (currentError) {
      setError(currentError.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-shell">
      <section className="login-panel login-panel-wide">
        <div className="login-showcase">
          <p className="eyebrow">FinFlow</p>
          <h1>Управление заявками и процессами согласования</h1>
          <p className="hero-copy">
            FinFlow помогает сотрудникам отправлять заявки, менеджерам быстро принимать решения, а
            администраторам держать под контролем пользователей, историю и журнал действий.
          </p>
        </div>

        <div className="login-auth">
          <div className="auth-mode-switch">
            <button className={mode === 'login' ? 'active' : ''} onClick={() => setMode('login')} type="button">
              Вход
            </button>
            <button className={mode === 'register' ? 'active' : ''} onClick={() => setMode('register')} type="button">
              Регистрация
            </button>
          </div>

          {mode === 'login' ? (
            <form className="stack-form" onSubmit={handleLogin}>
              <label>
                <span>Логин</span>
                <input
                  value={loginForm.login}
                  onChange={(event) => setLoginForm((state) => ({ ...state, login: event.target.value }))}
                />
              </label>
              <label>
                <span>Пароль</span>
                <div className="password-field">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={loginForm.password}
                    onChange={(event) => setLoginForm((state) => ({ ...state, password: event.target.value }))}
                  />
                  <button className="password-toggle" onClick={() => setShowPassword((value) => !value)} type="button">
                    {showPassword ? 'Скрыть' : 'Показать'}
                  </button>
                </div>
              </label>
              {error ? <p className="form-error">{error}</p> : null}
              <button className="primary-button full-width" disabled={loading} type="submit">
                {loading ? 'Вход...' : 'Войти'}
              </button>
            </form>
          ) : (
            <form className="stack-form" onSubmit={handleRegister}>
              <div className="field-grid two-cols">
                <label>
                  <span>Имя</span>
                  <input
                    value={registerForm.firstName}
                    onChange={(event) => setRegisterForm((state) => ({ ...state, firstName: event.target.value }))}
                  />
                </label>
                <label>
                  <span>Фамилия</span>
                  <input
                    value={registerForm.lastName}
                    onChange={(event) => setRegisterForm((state) => ({ ...state, lastName: event.target.value }))}
                  />
                </label>
              </div>
              <label>
                <span>Логин</span>
                <input
                  value={registerForm.login}
                  onChange={(event) => setRegisterForm((state) => ({ ...state, login: event.target.value }))}
                />
              </label>
              <label>
                <span>Email</span>
                <input
                  type="email"
                  value={registerForm.email}
                  onChange={(event) => setRegisterForm((state) => ({ ...state, email: event.target.value }))}
                />
              </label>
              <label>
                <span>Телефон</span>
                <input
                  value={registerForm.phone}
                  onChange={(event) => setRegisterForm((state) => ({ ...state, phone: event.target.value }))}
                />
              </label>
              <label>
                <span>Пароль</span>
                <div className="password-field">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={registerForm.password}
                    onChange={(event) => setRegisterForm((state) => ({ ...state, password: event.target.value }))}
                  />
                  <button className="password-toggle" onClick={() => setShowPassword((value) => !value)} type="button">
                    {showPassword ? 'Скрыть' : 'Показать'}
                  </button>
                </div>
              </label>
              {error ? <p className="form-error">{error}</p> : null}
              <button className="primary-button full-width" disabled={loading} type="submit">
                {loading ? 'Создание...' : 'Зарегистрироваться'}
              </button>
            </form>
          )}

          <div className="demo-accounts">
            {accounts.map(([login, password, role]) => (
              <button key={login} className="auth-card" onClick={() => setLoginForm({ login, password })} type="button">
                <span className="auth-role">{role}</span>
                <strong>{login}</strong>
                <p>••••••</p>
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
