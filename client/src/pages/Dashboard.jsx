import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function Dashboard() {
  const { user, logout } = useAuth();
  return (
    <div className="min-h-screen">
      <header className="flex items-center justify-between border-b border-slate-300 px-6 py-4">
        <strong>DevReview AI</strong>
        <button onClick={logout} className="rounded border border-slate-400 px-3 py-1">Log out</button>
      </header>
      <main className="mx-auto max-w-4xl px-6 py-10">
        <h1 className="text-2xl font-semibold">Welcome, {user.name}</h1>
        <p className="mt-2">You have no reviews yet.</p>
        <Link to="/review" className="mt-4 inline-block rounded bg-blue-700 px-4 py-2 text-white">Open code workspace</Link>{' '}
        <Link to="/repositories" className="ml-3 inline-block rounded border border-slate-400 px-4 py-2">GitHub repositories</Link>
      </main>
    </div>
  );
}
