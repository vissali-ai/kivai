import { ToolEditorialLayout } from "@/components/tools/tool-editorial-layout";
import { buildToolPageSchema } from "@/lib/tool-page-schema";
import { getToolMetadataAsync } from "@/lib/seo";
import SeparateAudioBySilenceClient from "./separar-audio-por-silencio-client";

const faqs = [
  { question: "Como a ferramenta encontra os pontos para dividir?", answer: "Com horários informados, o Kivai usa esses pontos diretamente. Se você informar somente os nomes ou deixar a lista vazia, o Kivai detecta as pausas no áudio. O Gemini identifica as músicas nos trechos encontrados, mas não executa os cortes." },
  { question: "Posso revisar as faixas antes de exportar?", answer: "Depois de gerar, ouça a prévia de cada faixa e edite título, artista, álbum e nome do arquivo antes de baixar." },
  { question: "O silêncio entre as faixas é mantido?", answer: "Os intervalos identificados como silêncio são removidos das faixas geradas." },
  { question: "Meu áudio é enviado ao Gemini?", answer: "Quando você informa horários, o áudio não é enviado ao Gemini. Quando informa somente nomes ou deixa a lista vazia, o áudio é enviado temporariamente ao Gemini para identificar título, artista e álbum dos trechos que o Kivai separou por silêncio." },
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
    description: "Separe músicas por pontos de início em MM:SS ou HH:MM:SS. Se informar somente os nomes ou deixar a lista vazia, o Kivai detecta pausas e o Gemini identifica as músicas, sem executar os cortes. Exporte MP3 ou ZIP.",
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
        "Separe uma gravação longa em faixas MP3: informe horários e nomes para cortes exatos; informe somente os nomes para o Kivai detectar pausas e o Gemini identificar as músicas; ou deixe a lista vazia para detecção e identificação automáticas.",
        "Com horários informados, o Kivai executa os cortes nesses pontos e não chama o Gemini. Com somente os nomes, o Kivai detecta as pausas e o Gemini identifica as músicas, associando os títulos na ordem da lista. Sem lista, o Gemini identifica título, artista e álbum de cada trecho detectado. O Kivai sempre executa os cortes e gera os MP3; o Gemini não corta o áudio.",
      ]}
      useCases={[
        { title: "Separar por pontos de início", description: "Cole uma lista no formato MM:SS ou HH:MM:SS NOME DA MÚSICA para cortar cada faixa nos pontos informados, mesmo sem silêncio entre elas." },
        { title: "Identificar com lista de nomes", description: "Informe somente os títulos: o Kivai detecta pausas e o Gemini identifica os dados das músicas, associando os resultados pela ordem." },
        { title: "Organizar gravações", description: "Localize pausas em entrevistas, aulas ou sessões gravadas e gere as divisões no navegador." },
        { title: "Baixar faixas em lote", description: "Confira as prévias, edite os nomes e baixe uma faixa ou todas juntas em ZIP." },
      ]}
      steps={["Selecione um áudio compatível.", "Opcionalmente, informe horários e nomes (MM:SS ou HH:MM:SS) para cortes exatos, ou cole somente os nomes das músicas, um por linha. Sem horários, o Kivai detecta pausas e o Gemini identifica as músicas.", "Clique em Separar e gerar faixas MP3. O Kivai executa todos os cortes; o Gemini apenas identifica as músicas.", "Ouça as prévias, revise os nomes e baixe os MP3 individualmente ou o álbum completo em ZIP."]}
      specifications={[
        { label: "Entrada", value: "Áudio MP3, WAV, M4A, AAC, FLAC, OGG, Opus ou WebM, conforme suporte do navegador." },
        { label: "Controles", value: "Lista opcional de pontos de início em MM:SS ou HH:MM:SS com nome da faixa; sem lista, limite de volume e duração mínima da pausa configuráveis." },
        { label: "Saída", value: "Faixas MP3 individuais e álbum completo em ZIP, gratuitamente." },
        { label: "Processamento", value: "Cortes executados pelo Kivai por horários informados ou por pausas detectadas localmente. O Gemini identifica as músicas quando a lista contém somente nomes ou está vazia. Limite de 150 MB e 4 horas." },
      ]}
      privacy="Com horários informados, o Kivai realiza os cortes no navegador sem enviar o áudio ao Gemini. Quando você informa somente os nomes ou deixa a lista vazia, o áudio é enviado temporariamente ao Gemini para identificar as músicas nos trechos que o Kivai detectou por silêncio. O Gemini não executa cortes; a detecção de pausas, os cortes e a conversão MP3 são realizados pelo Kivai no navegador."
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
