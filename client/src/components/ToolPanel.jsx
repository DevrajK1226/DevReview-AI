import { useState } from 'react';
import { api } from '../services/api.js';

const MODES = {
  debug: 'Debug', explain: 'Explain', optimize: 'Optimize', complexity: 'Complexity',
  'generate-tests': 'Generate tests', documentation: 'Documentation',
};
const COMPARABLE = ['debug', 'optimize', 'documentation'];
const button = 'rounded border border-slate-400 px-3 py-1 disabled:opacity-50';

export default function ToolPanel({ code, language, disabled, onCompare }) {
  const [mode, setMode] = useState('debug');
  const [errorLog, setErrorLog] = useState('');
  const [result, setResult] = useState(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const run = async () => {
    setBusy(true);
    setMessage('');
    setResult(null);
    try {
      const { data } = await api.post(`/ai/${mode}`, { code, language, errorLog, consent: true }, { timeout: 150000 });
      setResult({ ...data.data, mode, original: code });
    } catch (err) {
      setMessage(err.response?.data?.error?.message ?? 'Cannot reach the server');
    } finally {
      setBusy(false);
    }
  };

  const copy = () => navigator.clipboard.writeText(result.code)
    .then(() => setMessage('Copied'), () => setMessage('Copy failed'));

  return (
    <section className="mt-8 border-t border-slate-300 pt-4">
      <h2 className="text-xl font-semibold">Developer tools</h2>
      <div className="my-3 flex gap-3">
        <select aria-label="Tool" value={mode} onChange={(e) => setMode(e.target.value)} className={button}>
          {Object.entries(MODES).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
        <button className={button} onClick={run} disabled={disabled || busy}>{busy ? 'Working…' : 'Run tool'}</button>
      </div>
      {mode === 'debug' && (
        <label className="block">
          Error log (optional)
          <textarea value={errorLog} onChange={(e) => setErrorLog(e.target.value)} maxLength={10000} rows={4}
            className="mt-1 w-full rounded border border-slate-400 p-2 font-mono text-sm" />
        </label>
      )}
      {message && <p role="status">{message}</p>}
      {result && (
        <div className="mt-3">
          <h3 className="font-semibold">{MODES[result.mode]} result</h3>
          {result.time && <p>Time: {result.time} · Space: {result.space}</p>}
          <p className="whitespace-pre-wrap">{result.explanation}</p>
          {result.code && (
            <>
              <pre className="my-3 overflow-x-auto rounded bg-slate-100 p-3 text-sm text-slate-900">{result.code}</pre>
              <button className={button} onClick={copy}>Copy</button>{' '}
              {COMPARABLE.includes(result.mode) && (
                <button className={button} onClick={() => onCompare(result.original, result.code)}>Compare</button>
              )}
              <p className="mt-2 text-sm">Not verified or applied. Run and check it yourself.</p>
            </>
          )}
        </div>
      )}
    </section>
  );
}
