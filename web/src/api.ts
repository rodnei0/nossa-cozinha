/** Chamadas ao servidor. Erros viram `ErroDaApi` com a mensagem pronta para mostrar. */

export class ErroDaApi extends Error {
  constructor(readonly status: number, mensagem: string) { super(mensagem); }
}

export async function api<T>(caminho: string, metodo = 'GET', corpo?: unknown): Promise<T> {
  const r = await fetch(`/api${caminho}`, {
    method: metodo,
    credentials: 'same-origin',
    headers: corpo !== undefined ? { 'content-type': 'application/json' } : {},
    ...(corpo !== undefined ? { body: JSON.stringify(corpo) } : {}),
  });
  if (r.status === 204) return undefined as T;
  const dados = (await r.json().catch(() => null)) as { erro?: string } | null;
  if (!r.ok) throw new ErroDaApi(r.status, dados?.erro ?? 'Algo deu errado. Tente de novo.');
  return dados as T;
}

export async function sair(): Promise<void> {
  await fetch('/auth/sair', { method: 'POST', credentials: 'same-origin' });
}
