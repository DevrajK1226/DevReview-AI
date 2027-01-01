import { httpError } from '../middleware/errorHandler.js';
import Integration from '../models/Integration.js';
import { decrypt } from './crypto.js';

const LANGUAGES = { js: 'javascript', jsx: 'javascript', mjs: 'javascript', cjs: 'javascript', ts: 'typescript', tsx: 'typescript', py: 'python', java: 'java', cpp: 'cpp', cc: 'cpp', h: 'cpp', hpp: 'cpp' };
const languageFor = (path) => LANGUAGES[path.split('.').pop().toLowerCase()];
const SKIP = /(^|\/)(node_modules|dist|build|coverage|vendor)\//;

export function createGithub(env, fetchImpl = fetch) {
  async function get(path, token) {
    const res = await fetchImpl(`https://api.github.com${path}`, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'User-Agent': 'DevReview-AI' },
      signal: AbortSignal.timeout(15_000),
    });
    if (res.ok) return res.json();
    // Not 401: the client would treat that as an expired DevReview session.
    if (res.status === 401) throw httpError(409, 'GITHUB_RECONNECT', 'GitHub access expired. Disconnect and connect again.');
    if (res.status === 404 || res.status === 409) throw httpError(404, 'NOT_FOUND', 'Not found on GitHub, or the repository is empty');
    throw httpError(502, 'GITHUB_ERROR', 'GitHub request failed. Try again later.');
  }

  async function connection(userId) {
    const saved = await Integration.findOne({ userId });
    if (!saved) throw httpError(409, 'GITHUB_NOT_CONNECTED', 'Connect your GitHub account first');
    return { login: saved.login, githubId: saved.githubId, token: decrypt(saved.token, env.ENCRYPTION_KEY) };
  }

  // Only public repositories owned by the connected account are allowed.
  async function ownedRepo(userId, name) {
    if (!/^[\w.-]{1,100}$/.test(name) || /^\.+$/.test(name)) throw httpError(400, 'BAD_REPO', 'Invalid repository name');
    const conn = await connection(userId);
    const repo = await get(`/repos/${conn.login}/${name}`, conn.token);
    if (repo.private || repo.owner.id !== conn.githubId) throw httpError(404, 'NOT_FOUND', 'Repository not found');
    return { base: `/repos/${conn.login}/${name}`, branch: repo.default_branch, token: conn.token };
  }

  return {
    get,
    async repositories(userId) {
      const { token } = await connection(userId);
      const repos = await get('/user/repos?visibility=public&affiliation=owner&sort=updated&per_page=100', token);
      return repos.map((r) => r.name);
    },
    async tree(userId, name) {
      const { base, branch, token } = await ownedRepo(userId, name);
      const { sha } = await get(`${base}/commits/${encodeURIComponent(branch)}`, token);
      const { tree, truncated } = await get(`${base}/git/trees/${sha}?recursive=1`, token);
      const files = tree
        .filter((f) => f.type === 'blob' && f.size <= 50000 && languageFor(f.path) && !SKIP.test(f.path))
        .map((f) => f.path);
      return { commitSha: sha, files: files.slice(0, 100), truncated: truncated || files.length > 100 };
    },
    async file(userId, name, path, sha) {
      const language = languageFor(path);
      const parts = path.split('/');
      if (!language || !/^[0-9a-f]{40}$/.test(sha) || parts.some((p) => !p || p === '.' || p === '..')) {
        throw httpError(400, 'BAD_FILE', 'Unsupported file or commit');
      }
      const { base, token } = await ownedRepo(userId, name);
      const file = await get(`${base}/contents/${parts.map(encodeURIComponent).join('/')}?ref=${sha}`, token);
      if (file.type !== 'file' || file.size > 200000) throw httpError(400, 'BAD_FILE', 'File cannot be reviewed');
      const code = Buffer.from(file.content ?? '', 'base64').toString('utf8');
      if (code.includes('\0') || code.length > 50000) throw httpError(400, 'BAD_FILE', 'File is binary or too large');
      return { code, language, filePath: path, commitSha: sha };
    },
  };
}
