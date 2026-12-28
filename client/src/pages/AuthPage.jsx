import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

const FIELDS = {
  name: { label: 'Name', type: 'text', autoComplete: 'name', minLength: 2 },
  email: { label: 'Email', type: 'email', autoComplete: 'email' },
  password: { label: 'Password', type: 'password', minLength: 8 },
};

export default function AuthPage({ mode }) {
  const { signIn } = useAuth();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const register = mode === 'register';

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await signIn(mode, Object.fromEntries(new FormData(event.target)));
    } catch (err) {
      setError(err.response?.data?.error?.message ?? 'Cannot reach the server');
      setBusy(false);
    }
  };

  return (
    <main className="mx-auto max-w-sm px-6 py-16">
      <h1 className="text-2xl font-semibold">{register ? 'Create your account' : 'Log in to DevReview AI'}</h1>
      <form onSubmit={submit} className="mt-6 space-y-4">
        {(register ? ['name', 'email', 'password'] : ['email', 'password']).map((key) => {
          const { label, ...input } = FIELDS[key];
          return (
            <label key={key} className="block">
              {label}
              <input name={key} required {...input} className="mt-1 w-full rounded border border-slate-400 p-2" />
            </label>
          );
        })}
        {error && <p role="alert" className="text-red-700">{error}</p>}
        <button disabled={busy} className="w-full rounded bg-blue-700 p-2 text-white disabled:opacity-60">
          {register ? 'Create account' : 'Log in'}
        </button>
      </form>
      <Link to={register ? '/login' : '/register'} className="mt-4 inline-block text-blue-700 underline">
        {register ? 'I already have an account' : 'Create an account'}
      </Link>
    </main>
  );
}
