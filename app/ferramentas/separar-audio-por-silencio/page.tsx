import { ToolEditorialLayout } from "@/components/tools/tool-editorial-layout";
import { buildToolPageSchema } from "@/lib/tool-page-schema";
import { getToolMetadataAsync } from "@/lib/seo";
import SeparateAudioBySilenceClient from "./separar-audio-por-silencio-client";

const faqs = [
  { question: "Como a ferramenta encontra os pontos para dividir?", answer: "Ela mede o volume do áudio em intervalos curtos e considera uma pausa quando o nível fica abaixo do limite escolhido pelo tempo mínimo configurado." },
  { question: "Posso revisar as faixas antes de exportar?", answer: "Sim. Ouça uma prévia de cada intervalo, confira os tempos e edite título, artista, álbum e nome de arquivo antes de baixar." },
  { question: "O silêncio entre as faixas é mantido?", answer: "Os intervalos identificados como silêncio são removidos das faixas geradas." },
  { question: "Meu áudio é enviado ao Kivai?", answer: "Ao selecionar um arquivo, o áudio é enviado em blocos ao Gemini (Google), que analisa os cortes e tenta identificar as faixas. O Kivai solicita a exclusão ao concluir; o Google exclui em até 48 horas os arquivos de uma análise interrompida." },
  { question: "A IA consegue identificar músicas em uma gravação ao vivo?", answer: "A IA pode sugerir cortes e tentar reconhecer título, artista e álbum, mas o reconhecimento e os tempos podem estar incorretos. Confira cada trecho no player e edite os dados antes de baixar." },
  { question: "Como posso baixar as músicas separadas?", answer: "Baixe cada faixa MP3 individualmente ou reúna o álbum inteiro, com os nomes revisados, em um arquivo ZIP." },
];

export async function generateMetadata() {
  return getToolMetadataAsync("separar-audio-por-silencio");
}

export default function SeparateAudioBySilencePage() {
  const schema = buildToolPageSchema({
    name: "Separar Áudio por Silêncio",
    slug: "separar-audio-por-silencio",
    description: "Ferramenta gratuita para separar áudio com análise automática por IA Gemini. Revise cortes e nomes, ouça as faixas e baixe MP3 individuais ou o álbum em ZIP.",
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
        "Use esta ferramenta gratuita para separar músicas ou outros trechos de uma gravação longa por intervalos de silêncio. A análise local mede o nível do áudio e sugere onde cada faixa começa e termina.",
        "Ao selecionar um arquivo, o Gemini analisa automaticamente o áudio para sugerir os limites entre músicas e tentar reconhecer título, artista e álbum. Revise os tempos, ouça cada trecho e edite os nomes antes de gerar MP3 individuais ou ZIP. A detecção por silêncio também pode ser usada localmente.",
      ]}
      useCases={[
        { title: "Separar músicas com pausas", description: "Divida uma sequência de músicas gravada em um único arquivo quando houver pausas entre elas, usando detecção local." },
        { title: "Analisar gravação ao vivo", description: "Use a análise automática por IA para sugerir possíveis transições entre músicas em uma gravação contínua." },
        { title: "Organizar gravações", description: "Localize pausas em entrevistas, aulas ou sessões gravadas para sugerir divisões." },
        { title: "Baixar faixas em lote", description: "Confira os resultados e baixe uma faixa ou todas juntas em ZIP." },
      ]}
      steps={["Selecione um áudio compatível.", "O Gemini analisa automaticamente o áudio e sugere cortes em gravações contínuas; você também pode detectar pausas localmente.", "Confira o tempo e a prévia de cada faixa; revise os nomes sugeridos.", "Gere os MP3 e edite título, artista, álbum e nome do arquivo.", "Baixe cada faixa individualmente ou o álbum completo em ZIP, gratuitamente."]}
      specifications={[
        { label: "Entrada", value: "Áudio MP3, WAV, M4A, AAC, FLAC, OGG, Opus ou WebM, conforme suporte do navegador." },
        { label: "Controles", value: "Limite de volume configurável em decibéis e duração mínima da pausa." },
        { label: "Saída", value: "Faixas MP3 individuais e álbum completo em ZIP, gratuitamente." },
        { label: "Processamento", value: "Análise automática com Gemini para sugerir cortes e metadados, até 150 MB; detecção por silêncio e conversão no navegador." },
      ]}
      privacy="Ao selecionar o arquivo, o áudio (até 150 MB) é transmitido em blocos pelo servidor do Kivai ao Gemini/Google para análise automática e sugestões de cortes e metadados. O Kivai solicita a exclusão do arquivo ao concluir; se o processo for interrompido, o Google o remove em até 48 horas. Detecção por silêncio, prévias e conversão MP3 acontecem no navegador. A ferramenta é gratuita e o uso da IA depende das cotas e da disponibilidade do Gemini."
      limitations={[
        "Pausas suaves podem exigir um limite de volume menor; revise os cortes antes de exportar.",
        "Uma pausa dentro de uma música também pode ser detectada como divisão.",
        "Sugestões de cortes, títulos, artistas e álbuns da IA podem conter erros; confira o áudio e revise os campos antes de baixar.",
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
