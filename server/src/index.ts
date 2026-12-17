import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { criarApp } from './app.js';
import { googleDeVerdade } from './auth.js';
import { lerConfig } from './config.js';
import { conectar, migrar } from './db/index.js';
import { semear } from './semente.js';

const config = lerConfig();
const url = process.env.DATABASE_URL;
if (!url) throw new Error('Defina DATABASE_URL.');
const { db, pool } = conectar(url);
await migrar(db);
await semear(db, config);

const pastaWeb = process.env.PASTA_WEB
  ?? path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../web/dist');
const app = criarApp({
  db, config, google: googleDeVerdade(config),
  ...(existsSync(path.join(pastaWeb, 'index.html')) ? { pastaWeb } : {}),
});

const porta = Number(process.env.PORT ?? 3001);
const servidor = app.listen(porta, () => {
  console.log(`Nossa Cozinha na porta ${porta} (${config.urlPublica})${config.loginDev ? ' com LOGIN_DEV' : ''}`);
});

const parar = () => { servidor.close(() => pool.end().then(() => process.exit(0))); };
process.on('SIGTERM', parar);
process.on('SIGINT', parar);
