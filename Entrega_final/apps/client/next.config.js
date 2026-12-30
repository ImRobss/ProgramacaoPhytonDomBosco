//@ts-check

/** @type {import('next').NextConfig} */
const nextConfig = {
  // A lista busca as próximas páginas pelo navegador. Passando pelo endereço do próprio site não
  // depende do CORS da API, então funciona também nos links de prévia da Vercel.
  async rewrites() {
    const api = process.env.API_URL ?? 'http://localhost:8000';
    return [{ source: '/api/vagas', destination: `${api}/painel/vagas` }];
  },
};

module.exports = nextConfig;
