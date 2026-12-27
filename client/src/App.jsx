import axios from 'axios';
import { useEffect, useState } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';

const api = axios.create({ baseURL: import.meta.env.VITE_API_URL, timeout: 8000 });

const MESSAGES = {
  checking: 'Checking the API…',
  connected: 'API and database are connected.',
  disconnected: 'API is running, but the database is disconnected.',
  offline: 'Cannot reach the API. Start the server, then reload.',
};

function Home() {
  const [status, setStatus] = useState('checking');

  useEffect(() => {
    api.get('/health')
      .then((res) => setStatus(res.data.data.db))
      .catch(() => setStatus('offline'));
  }, []);

  return (
    <main className="mx-auto max-w-2xl px-6 py-16">
      <h1 className="text-3xl font-semibold">DevReview AI</h1>
      <p className="mt-2">Review, debug and understand your code.</p>
      <p role="status" className="mt-8 border-l-4 border-blue-600 pl-4">{MESSAGES[status]}</p>
    </main>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
      </Routes>
    </BrowserRouter>
  );
}
