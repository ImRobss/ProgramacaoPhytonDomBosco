'use client';

// O layout também busca GET /painel; se ele falhar, o error.tsx não aparece e cai aqui
export default function ErroGlobal({
  reset,
}: {
  error: Error;
  reset: () => void;
}) {
  return (
    <html lang="pt-BR">
      <body style={{ fontFamily: 'system-ui, sans-serif', padding: '2rem' }}>
        <h1>Não foi possível carregar as vagas</h1>
        <p>
          O painel busca os dados na API. Confira se ela está no ar (
          <code>pnpm dev</code> sobe as duas) e se <code>API_URL</code> aponta
          para ela.
        </p>
        <button type="button" onClick={reset}>
          Tentar de novo
        </button>
      </body>
    </html>
  );
}
