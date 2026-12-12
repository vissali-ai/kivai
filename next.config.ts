import type { NextConfig } from "next";

const supabaseUrl = process.env.SUPABASE_URL;
const blogBucket = process.env.SUPABASE_BLOG_BUCKET ?? "blog-media";
const supabaseHostname = supabaseUrl
  ? new URL(supabaseUrl).hostname
  : "fphphknegwlgydwulehl.supabase.co";

const nextConfig: NextConfig = {
  async headers() {
    return [{
      source: "/sw.js",
      headers: [
        { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
        { key: "Content-Type", value: "application/javascript; charset=utf-8" },
      ],
    }, {
      // Sempre revalidar o HTML do cadastro apos publicacoes de interface.
      // Nao altera o cache de imagens/JS/CSS nem APIs do projeto.
      source: "/conta/cadastro",
      headers: [
        { key: "Cache-Control", value: "private, no-store, max-age=0, must-revalidate" },
      ],
    }];
  },
  async redirects() {
    return [
      {
        source: "/ferramentas/instagram-follow-analyzer",
        destination: "/ferramentas/analisador-de-seguidores-instagram",
        permanent: true,
      },
    ];
  },
  images: {
    remotePatterns: [blogBucket, "music-media"].map((bucket) => ({
      protocol: "https" as const,
      hostname: supabaseHostname,
      port: "",
      pathname: `/storage/v1/object/public/${bucket}/**`,
      search: "",
    })),
    // Limita as larguras candidatas às dimensões realmente úteis no layout do Kivai.
    // Evita variantes gigantes de 1920/3840 px para páginas com conteúdo limitado.
    deviceSizes: [640, 828, 1080, 1280, 1600, 2048],
    // Mantém tamanhos pequenos usados por miniaturas e capas em cards.
    imageSizes: [32, 48, 64, 96, 128, 256, 384],
    // Padroniza a qualidade e impede variantes por valores arbitrários.
    qualities: [75],
    // As imagens enviadas pelo Kivai usam caminhos versionados/únicos.
    // Um cache de 7 dias reduz reprocessamentos sem impedir atualização por nova URL.
    minimumCacheTTL: 60 * 60 * 24 * 7,
  },
};

export default nextConfig;
