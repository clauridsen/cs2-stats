const USER_AGENT = 'CS2-Stats-Desktop';
const TIMEOUT_MS = 20_000;

class HttpError extends Error {
  constructor(status) {
    super(`HTTP ${status}`);
    this.status = status;
  }
}

async function request(url, headers = {}) {
  const response = await fetch(url, {
    headers: { 'User-Agent': USER_AGENT, ...headers },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new HttpError(response.status);
  return response;
}

const getJson = async (url, headers) => (await request(url, headers)).json();
const getText = async (url, headers) => (await request(url, headers)).text();

module.exports = { HttpError, USER_AGENT, getJson, getText };
