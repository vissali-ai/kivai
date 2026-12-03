import { ToolEditorialLayout } from "@/components/tools/tool-editorial-layout";
import { buildToolPageSchema } from "@/lib/tool-page-schema";
import { getToolMetadataAsync } from "@/lib/seo";
import SeparateAudioBySilenceClient from "./separar-audio-por-silencio-client";

const faqs = [
  { question: "Como a ferramenta encontra os pontos para dividir?", answer: "Ela mede o volume do áudio em intervalos curtos e considera uma pausa quando o nível fica abaixo do limite escolhido pelo tempo mínimo configurado." },
  { question: "Posso revisar as faixas antes de exportar?", answer: "Sim. A ferramenta mostra os intervalos detectados e as durações estimadas antes de gerar os arquivos." },
  { question: "O silêncio entre as faixas é mantido?", answer: "Os intervalos identificados como silêncio são removidos das faixas geradas." },
  { question: "Meu áudio é enviado ao Kivai?", answer: "Não. A análise e a conversão acontecem localmente no navegador." },
  { question: "Qual é o formato das faixas separadas?", answer: "A ferramenta gera arquivos MP3 e também permite baixar todas as faixas em um ZIP." },
];

export async function generateMetadata() {
  return getToolMetadataAsync("separar-audio-por-silencio");
}

export default function SeparateAudioBySilencePage() {
  const schema = buildToolPageSchema({
    name: "Separar Áudio por Silêncio",
    slug: "separar-audio-por-silencio",
    description: "Detecte pausas em um áudio longo, revise os cortes e baixe as faixas separadas em MP3.",
    applicationCategory: "MultimediaApplication",
    breadcrumbs: [
      { name: "Início", href: "/" },
      { name: "Ferramentas", href: "/ferramentas" },
      { name: "Vídeos", href: "/ferramentas/videos" },
      { name: "Separar Áudio por Silêncio", href: "/ferramentas/separar-audio-por-silencio" },
    ],
    faqs,
  });

  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }} />
    <SeparateAudioBySilenceClient />
    <ToolEditorialLayout
      slug="separar-audio-por-silencio"
      overview={[
        "Separe músicas ou outros trechos de uma gravação longa usando os intervalos de silêncio como referência. A ferramenta analisa o nível de áudio e sugere onde cada faixa começa e termina.",
        "Você pode ajustar o limite de volume e a duração mínima da pausa. Depois, confira os cortes sugeridos antes de gerar arquivos MP3 individuais e um pacote ZIP.",
      ]}
      useCases={[
        { title: "Separar músicas", description: "Divida uma sequência de músicas gravada em um único arquivo quando houver pausas entre elas." },
        { title: "Organizar gravações", description: "Localize pausas em entrevistas, aulas ou sessões gravadas para sugerir divisões." },
        { title: "Baixar faixas em lote", description: "Confira os resultados e baixe uma faixa ou todas juntas em ZIP." },
      ]}
      steps={["Selecione um áudio compatível.", "Ajuste o limite de volume e o tempo mínimo de silêncio.", "Detecte as pausas e revise as faixas sugeridas.", "Gere os MP3 e confira a reprodução de cada trecho.", "Baixe as faixas individualmente ou em um pacote ZIP."]}
      specifications={[
        { label: "Entrada", value: "Áudio MP3, WAV, M4A, AAC, FLAC, OGG, Opus ou WebM, conforme suporte do navegador." },
        { label: "Controles", value: "Limite de volume configurável em decibéis e duração mínima da pausa." },
        { label: "Saída", value: "Faixas MP3 individuais e pacote ZIP." },
        { label: "Processamento", value: "Análise e recodificação local no navegador." },
      ]}
      privacy="O arquivo é analisado e convertido localmente no seu navegador. O Kivai não recebe o áudio; os arquivos MP3 e o pacote ZIP são gerados no dispositivo."
      limitations={[
        "Pausas suaves podem exigir um limite de volume menor; revise os cortes antes de exportar.",
        "Uma pausa dentro de uma música também pode ser detectada como divisão.",
        "Os arquivos de saída são recodificados em MP3 e podem ter qualidade diferente do original.",
        "A compatibilidade de leitura e a velocidade de processamento variam conforme os codecs e recursos do navegador e do dispositivo.",
      ]}
      faqs={faqs}
      relatedTools={[
        { href: "/ferramentas/audio-para-youtube", label: "Áudio para YouTube" },
        { href: "/ferramentas/video-para-audio", label: "Vídeo para Áudio" },
        { href: "/ferramentas/dividir-video", label: "Dividir Vídeo" },
      ]}
    />
  </>;
}
