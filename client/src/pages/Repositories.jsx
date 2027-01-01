import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import ReviewPanel from '../components/ReviewPanel.jsx';
import { api } from '../services/api.js';

const button = 'rounded border border-slate-400 px-3 py-1 disabled:opacity-50';

export default function Repositories() {
  const [params] = useSearchParams();
  const [login, setLogin] = useState(undefined);
  const [repos, setRepos] = useState([]);
  const [repo, setRepo] = useState('');
  const [tree, setTree] = useState(null);
  const [file, setFile] = useState(null);
  const [result, setResult] = useState(null);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(params.get('github') === 'error' ? 'GitHub connection failed. Try again.' : '');

  // One place for loading and error handling.
  const run = async (action) => {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (err) {
      setError(err.response?.data?.error?.message ?? 'Cannot reach the server');
    } finally {
      setBusy(false);
    }
  };
  const get = async (url, config) => (await api.get(url, config)).data.data;

  useEffect(() => {
    run(async () => {
      const status = await get('/github/status');
      setLogin(status.login);
      if (status.login) setRepos(await get('/github/repositories'));
    });
  }, []);

  const connect = () => run(async () => { window.location.assign((await get('/auth/github')).url); });
  const disconnect = () => run(async () => {
    await api.delete('/github/disconnect');
    setLogin(null); setRepos([]); setRepo(''); setTree(null); setFile(null); setResult(null);
  });
  const openRepo = (name) => {
    setRepo(name); setTree(null); setFile(null); setResult(null);
    if (name) run(async () => setTree(await get(`/github/repositories/${name}/tree`)));
  };
  const openFile = (path) => run(async () => {
    setResult(null);
    setFile(await get(`/github/repositories/${repo}/file`, { params: { path, sha: tree.commitSha } }));
  });
  const review = () => run(async () => {
    const body = { consent, github: { repo, path: file.filePath, sha: file.commitSha } };
    setResult((await api.post('/reviews', body, { timeout: 150000 })).data.data);
  });

  return (
    <main className="mx-auto max-w-5xl px-6 py-8">
      <Link to="/dashboard" className="text-blue-700 underline">Back to dashboard</Link>
      <h1 className="mt-3 text-2xl font-semibold">GitHub repositories</h1>
      {error && <p role="alert" className="text-red-700">{error}</p>}
      {busy && <p role="status">Loading…</p>}
      {login === null && <button className={button} onClick={connect} disabled={busy}>Connect GitHub</button>}
      {login && (
        <>
          <p>Connected as {login}. <button className={button} onClick={disconnect}>Disconnect</button></p>
          <select aria-label="Repository" value={repo} onChange={(e) => openRepo(e.target.value)} disabled={busy} className={`${button} mt-3`}>
            <option value="">Choose a public repository</option>
            {repos.map((name) => <option key={name}>{name}</option>)}
          </select>
        </>
      )}
      {tree && (
        <>
          <p className="mt-3 text-sm">Commit {tree.commitSha.slice(0, 7)}{tree.truncated && ' · file list shortened'}</p>
          <ul className="max-h-56 overflow-auto border border-slate-300 p-2">
            {tree.files.map((path) => (
              <li key={path}><button className="underline" onClick={() => openFile(path)} disabled={busy}>{path}</button></li>
            ))}
            {!tree.files.length && <li>No supported files.</li>}
          </ul>
        </>
      )}
      {file && (
        <>
          <h2 className="mt-4 font-semibold">{file.filePath}</h2>
          <ol className="max-h-96 list-decimal overflow-auto border border-slate-300 py-2 pl-14 font-mono text-sm">
            {file.code.split('\n').map((line, i) => <li key={i} id={`line-${i + 1}`} className="whitespace-pre">{line}</li>)}
          </ol>
          <label className="my-3 block">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} /> Send this file to Google Gemini for review.
          </label>
          <button className={button} onClick={review} disabled={!consent || busy}>Review file</button>
        </>
      )}
      {result && <ReviewPanel result={result} onSelect={(line) => document.getElementById(`line-${line}`)?.scrollIntoView({ block: 'center' })} />}
    </main>
  );
}
