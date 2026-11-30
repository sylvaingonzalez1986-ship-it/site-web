import { createCareRegister } from './warehouse-care-browser.mjs';

const scenarios = new Set(['manuel', 'centrale']);
const endpoint = '/api/arena/placard/warehouse/care-orders';
const seedEndpoint = '/__warehouse-care-fixture';

async function readJson(request) {
  if (request.headers['content-type'] !== 'application/json') throw new Error('Données JSON attendues.');
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 65536) throw new Error('Données de démonstration trop volumineuses.');
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

export async function createWarehouseCarePreview() {
  const register = await createCareRegister();
  const middleware = async (request, response, next) => {
    const url = new URL(request.url, 'http://127.0.0.1');
    if (url.pathname === '/') {
      response.setHeader('Content-Security-Policy', "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; worker-src 'self' blob:; form-action 'self'; frame-ancestors 'none'; base-uri 'self'");
    }
    if (![endpoint, seedEndpoint].includes(url.pathname)) return next();
    const scenario = url.searchParams.get('scenario');
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('Content-Type', 'application/json');
    const reply = (status, body) => { response.statusCode = status; response.end(JSON.stringify(body)); };
    if (!scenarios.has(scenario)) return reply(404, {error:'Scénario de démonstration inconnu.'});
    if (request.headers.origin && request.headers.origin !== `http://${request.headers.host}`) {
      return reply(403, {error:'Accès réservé à la page de démonstration locale.'});
    }
    try {
      if (url.pathname === seedEndpoint && request.method === 'POST') {
        const { snapshot, nutritionStock } = await readJson(request);
        await register.seed(scenario, snapshot, nutritionStock);
        return reply(204);
      }
      if (url.pathname === endpoint && ['GET','POST'].includes(request.method)) {
        const result = await register.request(scenario, request.method === 'POST' ? await readJson(request) : null);
        if (result.owner) response.setHeader('X-Kq-Warehouse-Care-Account', result.owner);
        return reply(result.status, result.body);
      }
      return reply(405, {error:'Méthode indisponible pour cette adresse.'});
    } catch {
      return reply(400, {error:'Impossible de lire les données de démonstration.'});
    }
  };
  return {middleware, close: () => register.db.close()};
}
