import { ToolEditorialLayout } from "@/components/tools/tool-editorial-layout";
import { buildToolPageSchema } from "@/lib/tool-page-schema";
import { getToolMetadataAsync } from "@/lib/seo";
import SeparateAudioBySilenceClient from "./separar-audio-por-silencio-client";

const faqs = [
  { question: "Como a ferramenta encontra os pontos para dividir?", answer: "Você pode informar cada ponto de início no formato MM:SS ou HH:MM:SS, seguido do nome da música. O fim de cada faixa será o início da próxima; se a lista ficar vazia, o Kivai detecta pausas automaticamente." },
  { question: "Posso revisar as faixas antes de exportar?", answer: "Depois de gerar, ouça a prévia de cada faixa e edite título, artista, álbum e nome do arquivo antes de baixar." },
  { question: "O silêncio entre as faixas é mantido?", answer: "Os intervalos identificados como silêncio são removidos das faixas geradas." },
  { question: "Meu áudio é enviado ao Gemini?", answer: "Quando a lista de faixas é preenchida, os pontos de corte e os nomes são usados diretamente no navegador, sem análise do Gemini. Quando a lista fica vazia, o áudio é enviado temporariamente para identificação automática pelo Gemini." },
  { question: "A IA consegue identificar músicas em uma gravação ao vivo?", answer: "O Gemini tenta reconhecer título, artista e álbum para cada faixa já cortada localmente. A identificação pode estar incorreta, especialmente em gravações ao vivo; confira os previews e edite os campos antes de baixar." },
  { question: "Como posso baixar as músicas separadas?", answer: "Baixe cada faixa MP3 individualmente ou reúna o álbum inteiro, com os nomes revisados, em um arquivo ZIP." },
];

export async function generateMetadata() {
  return getToolMetadataAsync("separar-audio-por-silencio");
}

export default function SeparateAudioBySilencePage() {
  const schema = buildToolPageSchema({
    name: "Separar Áudio por Silêncio",
    slug: "separar-audio-por-silencio",
    description: "Separe um áudio em músicas informando os pontos de início no formato MM:SS ou HH:MM:SS e os nomes das faixas. Se não fornecer a lista, o Kivai detecta pausas e aciona o Gemini para identificar as músicas. Exporte MP3 individuais ou ZIP.",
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
        "Separe uma gravação longa em faixas MP3 de duas maneiras: informe os pontos de início no formato MM:SS ou HH:MM:SS com o nome de cada música ou deixe a lista vazia para o Kivai detectar as pausas automaticamente.",
        "Quando você informa a lista, o Kivai usa os pontos de início e os nomes exatamente como enviados, sem chamar o Gemini. Quando a lista está vazia, o Gemini tenta identificar as músicas após a detecção automática das pausas. Revise as prévias, edite os nomes se necessário e baixe arquivos individuais ou o álbum em ZIP.",
      ]}
      useCases={[
        { title: "Separar por pontos de início", description: "Cole uma lista no formato MM:SS ou HH:MM:SS NOME DA MÚSICA para cortar cada faixa nos pontos informados, mesmo sem silêncio entre elas." },
        { title: "Identificar automaticamente", description: "Sem uma lista de faixas, o Kivai detecta as pausas e utiliza o Gemini para sugerir os nomes das músicas." },
        { title: "Organizar gravações", description: "Localize pausas em entrevistas, aulas ou sessões gravadas e gere as divisões no navegador." },
        { title: "Baixar faixas em lote", description: "Confira as prévias, edite os nomes e baixe uma faixa ou todas juntas em ZIP." },
      ]}
      steps={["Selecione um áudio compatível.", "Opcionalmente, cole uma faixa por linha no formato MM:SS ou HH:MM:SS NOME DA MÚSICA. Se deixar a lista vazia, a detecção por silêncio e a identificação com Gemini serão automáticas.", "Clique em Separar e gerar faixas MP3. Cada faixa termina no início da próxima; a última termina no fim do áudio.", "Ouça as prévias, revise os nomes e baixe os MP3 individualmente ou o álbum completo em ZIP."]}
      specifications={[
        { label: "Entrada", value: "Áudio MP3, WAV, M4A, AAC, FLAC, OGG, Opus ou WebM, conforme suporte do navegador." },
        { label: "Controles", value: "Lista opcional de pontos de início em MM:SS ou HH:MM:SS com nome da faixa; sem lista, limite de volume e duração mínima da pausa configuráveis." },
        { label: "Saída", value: "Faixas MP3 individuais e álbum completo em ZIP, gratuitamente." },
        { label: "Processamento", value: "Cortes por pontos de início informados ou detecção automática de pausas no navegador. O Gemini é usado somente quando a lista não é fornecida. Limite de 150 MB e 4 horas." },
      ]}
      privacy="Quando você informa a lista de faixas, o Kivai usa os pontos de início e os nomes fornecidos para realizar os cortes no navegador, sem enviar o áudio ao Gemini. Quando a lista fica vazia, o áudio é enviado temporariamente ao Gemini para identificação automática das músicas. A detecção de pausas, os cortes e a conversão MP3 são realizados no navegador."
      limitations={[
        "Pausas suaves podem exigir um limite de volume mais alto (menos negativo); revise os resultados após a geração.",
        "Uma pausa longa dentro de uma música também pode ser detectada como divisão.",
        "A detecção automática depende de pausas audíveis. Para gravações sem pausas entre músicas, informe os pontos de início no formato MM:SS ou HH:MM:SS. A identificação do Gemini pode conter erros; confira as prévias antes de baixar.",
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
