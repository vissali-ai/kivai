import { ToolEditorialLayout } from "@/components/tools/tool-editorial-layout";
import { buildToolPageSchema } from "@/lib/tool-page-schema";
import { getToolMetadataAsync } from "@/lib/seo";
import SeparateAudioBySilenceClient from "./separar-audio-por-silencio-client";

const faqs = [
  { question: "Como a ferramenta encontra os pontos para dividir?", answer: "A detecção local mede o volume em intervalos curtos e considera as pausas conforme o limite de volume e o tempo mínimo escolhidos. Trechos menores que 30 segundos são unidos a uma faixa vizinha." },
  { question: "Posso revisar as faixas antes de exportar?", answer: "Depois de gerar, ouça a prévia de cada faixa e edite título, artista, álbum e nome do arquivo antes de baixar." },
  { question: "O silêncio entre as faixas é mantido?", answer: "Os intervalos identificados como silêncio são removidos das faixas geradas." },
  { question: "Meu áudio é enviado ao Kivai?", answer: "O áudio é enviado em blocos ao Gemini (Google) somente quando a pessoa clica em Separar e gerar, para tentar identificar nomes. A detecção de pausas e os cortes são feitos no navegador. O Kivai solicita a exclusão ao concluir; o Google exclui em até 48 horas os arquivos de uma análise interrompida." },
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
    description: "Ferramenta gratuita para detectar pausas localmente, identificar músicas com IA Gemini e gerar faixas MP3 em uma única etapa. Edite os nomes, ouça os previews e baixe faixas individuais ou o álbum em ZIP.",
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
        "Use esta ferramenta gratuita para detectar pausas em uma gravação longa e gerar faixas MP3 de uma só vez. O navegador mede o volume e define os cortes; intervalos que produziriam trechos menores que 30 segundos são unidos à faixa vizinha.",
        "Ao iniciar o processamento, o Gemini tenta reconhecer título, artista e álbum das faixas detectadas. A IA não escolhe nem altera cortes: toda a detecção de pausas e a conversão MP3 são feitas localmente. Depois da geração, ouça as prévias, edite os nomes e baixe arquivos individuais ou o álbum em ZIP.",
      ]}
      useCases={[
        { title: "Separar músicas com pausas", description: "Divida uma sequência gravada em um único arquivo quando houver pausas entre as músicas; os cortes são feitos no navegador." },
        { title: "Analisar gravação ao vivo", description: "Em gravações ao vivo, a detecção local ainda exige pausas audíveis; a IA ajuda somente a tentar identificar o nome das músicas." },
        { title: "Organizar gravações", description: "Localize pausas em entrevistas, aulas ou sessões gravadas e gere as divisões no navegador." },
        { title: "Baixar faixas em lote", description: "Confira as prévias, edite os nomes e baixe uma faixa ou todas juntas em ZIP." },
      ]}
      steps={["Selecione um áudio compatível.", "Clique em Separar e gerar faixas MP3: o navegador detecta as pausas, o Gemini tenta identificar as músicas e os arquivos são preparados em uma etapa.", "Ouça as prévias geradas e edite título, artista, álbum e nome de arquivo.", "Baixe faixas MP3 individualmente ou reúna o álbum completo em um ZIP gratuito."]}
      specifications={[
        { label: "Entrada", value: "Áudio MP3, WAV, M4A, AAC, FLAC, OGG, Opus ou WebM, conforme suporte do navegador." },
        { label: "Controles", value: "Limite de volume configurável em decibéis e duração mínima da pausa." },
        { label: "Saída", value: "Faixas MP3 individuais e álbum completo em ZIP, gratuitamente." },
        { label: "Processamento", value: "Identificação de título, artista e álbum com Gemini; detecção de pausas e conversão de até 150 MB e 4 horas no navegador." },
      ]}
      privacy="Ao clicar em Separar e gerar, o áudio (até 150 MB) é transmitido em blocos pelo servidor do Kivai ao Gemini/Google somente para tentar identificar título, artista e álbum nos intervalos definidos localmente. O Kivai solicita a exclusão do arquivo ao concluir; se o processo for interrompido, o Google o remove em até 48 horas. Detecção por silêncio, cortes, prévias e conversão MP3 acontecem no navegador. A ferramenta é gratuita e a identificação depende das cotas e da disponibilidade do Gemini."
      limitations={[
        "Pausas suaves podem exigir um limite de volume mais alto (menos negativo); revise os resultados após a geração.",
        "Uma pausa longa dentro de uma música também pode ser detectada como divisão.",
        "A detecção local depende de pausas audíveis; em gravações sem pausas entre músicas, os cortes podem exigir revisão manual em outro editor. Os nomes sugeridos pelo Gemini podem conter erros; confira os previews e revise os campos antes de baixar.",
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
