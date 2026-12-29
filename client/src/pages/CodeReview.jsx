import Editor, { DiffEditor } from '@monaco-editor/react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { LANGUAGES, MAX_CODE_LENGTH, readSourceFile } from '../utils/source.js';

const button = 'rounded border border-slate-400 px-3 py-1 disabled:opacity-50';
const options = { minimap: { enabled: false }, automaticLayout: true };
const loading = <p className="p-4">Loading editor…</p>;

export default function CodeReview() {
  const [code, setCode] = useState('');
  const [baseline, setBaseline] = useState('');
  const [language, setLanguage] = useState('javascript');
  const [showDiff, setShowDiff] = useState(false);
  const [error, setError] = useState('');
  const [reading, setReading] = useState(false);
  const tooLong = code.length > MAX_CODE_LENGTH;

  const upload = async (event) => {
    const file = event.target.files[0];
    event.target.value = ''; // lets the same file be chosen again
    if (!file) return;
    setReading(true);
    setError('');
    try {
      const source = await readSourceFile(file);
      setCode(source.code);
      setBaseline(source.code);
      setLanguage(source.language);
      setShowDiff(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setReading(false);
    }
  };

  return (
    <main className="mx-auto max-w-5xl px-6 py-8">
      <Link to="/dashboard" className="text-blue-700 underline">Back to dashboard</Link>
      <h1 className="mt-3 text-2xl font-semibold">Code workspace</h1>
      <p>Paste code into the editor, or upload a file.</p>

      <div className="my-4 flex flex-wrap items-center gap-3">
        <label>
          Language{' '}
          <select value={language} onChange={(e) => setLanguage(e.target.value)} className={button}>
            {Object.keys(LANGUAGES).map((key) => <option key={key}>{key}</option>)}
          </select>
        </label>
        <label>Upload <input type="file" onChange={upload} disabled={reading} className={button} /></label>
        <button className={button} onClick={() => setBaseline(code)} disabled={!code}>Set as original</button>
        <button className={button} onClick={() => setShowDiff(!showDiff)} disabled={!baseline}>
          {showDiff ? 'Back to editor' : 'Show diff'}
        </button>
      </div>

      {reading && <p role="status">Reading file…</p>}
      {error && <p role="alert" className="text-red-700">{error}</p>}

      <div className="border border-slate-300">
        {showDiff ? (
          <DiffEditor
            height="60vh" language={language} original={baseline} modified={code}
            loading={loading} options={{ ...options, readOnly: true }}
            keepCurrentOriginalModel keepCurrentModifiedModel
          />
        ) : (
          <Editor
            height="60vh" language={language} value={code} loading={loading} options={options}
            onChange={(value) => setCode(value ?? '')}
          />
        )}
      </div>
      <p className={tooLong ? 'text-red-700' : ''}>
        {code.length.toLocaleString()} / {MAX_CODE_LENGTH.toLocaleString()} characters
        {tooLong && '. Shorten the code before reviewing it.'}
        {!code && '. The editor is empty.'}
      </p>
    </main>
  );
}
