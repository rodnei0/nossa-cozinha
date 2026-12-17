export interface Config {
  urlPublica: string;
  fuso: string;
  /** id do morador -> e-mail Google aceito no login. */
  moradores: { id: string; nome: string; email: string }[];
  google: { clientId: string; clientSecret: string } | null;
  /** Login sem Google, só para desenvolvimento e testes. Nunca em produção. */
  loginDev: boolean;
  diasDeSessao: number;
}

const NOMES: Record<string, string> = { rodnei: 'Rodnei', erika: 'Erika' };

/** MORADORES="rodnei=email@gmail.com,erika=outro@gmail.com" (os mesmos ids do Nossa Rotina). */
export function lerMoradores(valor: string): Config['moradores'] {
  return valor.split(',').map((s) => s.trim()).filter(Boolean).map((par) => {
    const [id, email] = par.split('=').map((x) => x?.trim() ?? '');
    if (!id || !email || !email.includes('@')) throw new Error(`MORADORES inválido perto de "${par}"`);
    const nome = NOMES[id] ?? id.charAt(0).toUpperCase() + id.slice(1);
    return { id, nome, email: email.toLowerCase() };
  });
}

export function lerConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const producao = env.NODE_ENV === 'production';
  const loginDev = env.LOGIN_DEV === '1';
  if (producao && loginDev) throw new Error('LOGIN_DEV=1 não pode ser usado em produção.');
  const moradores = lerMoradores(env.MORADORES ?? '');
  if (moradores.length === 0) throw new Error('Defina MORADORES no .env (ex.: rodnei=voce@gmail.com,erika=ela@gmail.com).');
  const google = env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
    ? { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET }
    : null;
  if (producao && !google) throw new Error('Defina GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET.');
  return {
    urlPublica: (env.URL_PUBLICA ?? 'http://localhost:5174').replace(/\/$/, ''),
    fuso: env.FUSO ?? 'America/Cuiaba',
    moradores,
    google,
    loginDev,
    diasDeSessao: 180,
  };
}
