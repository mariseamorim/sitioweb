import type { NextConfig } from "next";
// eslint-disable-next-line @typescript-eslint/no-require-imports
const runtimeCaching = require("next-pwa/cache");

// eslint-disable-next-line @typescript-eslint/no-require-imports, @typescript-eslint/no-explicit-any
const withPWA = (require("next-pwa") as any)({
  dest: "public",
  disable: false,
  register: false,
  skipWaiting: true,
  // Sem rota especial para "/": ela entra na regra "telas" abaixo (espera curta e 90 dias), como as outras páginas.
  // A rota padrão do next-pwa para o endereço inicial não tinha limite de espera e falhava sem internet.
  cacheStartUrl: false,
  dynamicStartUrl: false,
  // Toda regra precisa de `options` (mesmo vazio): com `fallbacks`, o next-pwa lê options.precacheFallback de cada uma
  runtimeCaching: [
    { urlPattern: /\/api\/(?:auth(?:\/|$)|perfil(?:\/|$))/, handler: 'NetworkOnly', method: 'GET', options: {} },
    // Telas do site, guardadas por 90 dias (como a sessão) na regra "telas". A regra padrão do next-pwa ("others")
    // guardava por um dia, e quem ficava mais tempo sem internet caía na tela offline.
    // Painel ("/") e Ajuda vêm prontas do servidor com dados da pessoa: espera 3 s pela rede antes de usar a cópia.
    {
      urlPattern: ({ url, request }: { url: URL; request: Request }) =>
        url.origin === self.origin
        && (url.pathname === '/' || url.pathname === '/ajuda')
        && !request.headers.get('RSC'),
      handler: 'NetworkFirst',
      method: 'GET',
      options: { cacheName: 'telas', expiration: { maxEntries: 64, maxAgeSeconds: 60 * 60 * 24 * 90 }, networkTimeoutSeconds: 3 },
    },
    // As demais telas são cascas que buscam os dados pela API depois de abrir: abrem na hora pela cópia guardada e a cópia
    // é atualizada por trás. Com sinal fraco (o celular acha que está online, mas nada chega) é isso que evita a espera e a
    // tela branca. Depois de uma atualização do site, PwaRegistration refaz as cópias (refreshCachedPages).
    // As respostas de navegação interna (cabeçalho RSC) ficam na regra padrão.
    {
      urlPattern: ({ url, request }: { url: URL; request: Request }) =>
        url.origin === self.origin
        && !url.pathname.startsWith('/api/')
        && !url.pathname.startsWith('/_next/')
        && !/\.[a-z0-9]{2,5}$/i.test(url.pathname)
        && url.pathname !== '/' && url.pathname !== '/ajuda'
        && !request.headers.get('RSC'),
      handler: 'StaleWhileRevalidate',
      method: 'GET',
      options: { cacheName: 'telas', expiration: { maxEntries: 64, maxAgeSeconds: 60 * 60 * 24 * 90 } },
    },
    // A voz guarda os próprios arquivos no celular; sem isso o PWA faria outra cópia de 32 MB
    { urlPattern: /\/voz\//, handler: 'NetworkOnly', method: 'GET', options: {} },
    // Leitura da folha pela foto: worker, núcleo e idioma do OCR ficam guardados um ano depois da primeira leitura
    { urlPattern: /\/ocr\//, handler: 'CacheFirst', method: 'GET', options: { cacheName: 'ocr', expiration: { maxEntries: 8, maxAgeSeconds: 60 * 60 * 24 * 365 } } },
    ...runtimeCaching,
  ],
  // A voz sem internet (~38 MB) é baixada só por quem pedir, no Anota Aí Leite
  // O OCR (12 MB) também: baixado na primeira leitura e guardado pela regra abaixo
  publicExcludes: ["!noprecache/**/*", "!voz/**/*", "!ocr/**/*"],
  fallbacks: {
    document: "/offline",
  },
});

// Cabeçalhos de segurança de todas as respostas (site, PWA e API).
const isProd = process.env.NODE_ENV === "production";
// CSP em vigor: só o que não arrisca quebrar a voz, o OCR e as fotos. Ninguém embute o site em outra página
// (frame-ancestors), plugins ficam desligados, <base> e formulários não apontam para fora e, no ar, todo pedido vai por HTTPS.
const CSP_ENFORCED = [
  "object-src 'none'",
  "base-uri 'self'",
  "frame-ancestors 'none'",
  "form-action 'self' https://accounts.google.com",
  ...(isProd ? ["upgrade-insecure-requests"] : []),
].join("; ");
// CSP completa em observação (só registra em /api/csp-report, não bloqueia): scripts, conexões e workers só do próprio site.
// A voz roda o script baixado como blob: e o OCR/voz usam WebAssembly. Depois de conferir os registros, passa a valer.
const CSP_REPORT_ONLY = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob:${isProd ? "" : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "connect-src 'self' blob: data:",
  "worker-src 'self' blob:",
  "media-src 'self' blob: data:",
  "manifest-src 'self'",
  "report-uri /api/csp-report",
].join("; ");
const SECURITY_HEADERS = [
  { key: "Content-Security-Policy", value: CSP_ENFORCED },
  { key: "Content-Security-Policy-Report-Only", value: CSP_REPORT_ONLY },
  // Navegador só fala com o site por HTTPS por 2 anos, mesmo se a pessoa digitar http://
  ...(isProd ? [{ key: "Strict-Transport-Security", value: "max-age=63072000" }] : []),
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Câmera, microfone (voz) e localização só para o próprio site; o resto desligado
  { key: "Permissions-Policy", value: "camera=(self), microphone=(self), geolocation=(self), payment=(), usb=(), bluetooth=(), browsing-topics=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
  // Outros sites não podem carregar arquivos daqui pelo navegador (robôs de prévia, como os do WhatsApp e do Facebook, não são afetados).
  { key: "Cross-Origin-Resource-Policy", value: "same-site" },
];

const nextConfig: NextConfig = {
  // Não anuncia o Next.js no cabeçalho X-Powered-By
  poweredByHeader: false,
  // O next-pwa só funciona com webpack (usado no build). No `next dev` com Turbopack, esta linha evita o erro de configuração.
  turbopack: {},
  distDir: process.env.NEXT_DIST_DIR || ".next",
  images: {
    formats: ["image/avif", "image/webp"],
  },
  async headers() {
    return [
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }, { key: "Service-Worker-Allowed", value: "/" }] },
      { source: "/:path*", headers: SECURITY_HEADERS },
    ];
  },
};

export default withPWA(nextConfig);
