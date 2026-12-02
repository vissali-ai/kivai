import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { listMusicAlbumsPage } from "@/lib/music/repository";
import { getMusicPathPrefix, musicPath } from "@/lib/music/paths";
import { MusicAlbumSave } from "@/components/music/music-account-features";
import { AlbumPlayButton } from "@/components/music/album-play-button";
type PageProps={searchParams:Promise<{page?:string}>};
export const metadata:Metadata={title:"Todos os álbuns | Kivai Música",description:"Explore todos os álbuns publicados no Kivai Música, dos lançamentos mais recentes aos anteriores.",alternates:{canonical:"/musica/lancamentos"}};
export default async function MusicReleasesPage({searchParams}:PageProps){
 const params=await searchParams,raw=Number.parseInt(params.page??"1",10),page=Number.isFinite(raw)?Math.max(1,raw):1;
 const [listing,prefix]=await Promise.all([listMusicAlbumsPage(page,30),getMusicPathPrefix()]);
 const base=musicPath(prefix,"lancamentos"),href=(n:number)=>n===1?base:`${base}?page=${n}`;
 return <main className="min-h-screen bg-background px-4 pb-28 pt-24 text-foreground sm:px-6 sm:pt-20"><div className="mx-auto max-w-6xl">
 <Link href={prefix||"/"} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ChevronLeft className="size-4"/> Voltar para músicas</Link>
 <header className="mb-7 mt-5"><p className="text-xs font-semibold uppercase tracking-[.18em] text-primary">Catálogo completo</p><h1 className="mt-2 text-3xl font-bold sm:text-4xl">Todos os álbuns</h1></header>
 {listing.albums.length?<><div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-x-4 lg:grid-cols-6">{listing.albums.map(album=><article key={album.id+"-"+album.artist.slug} className="group mx-auto w-[85%] min-w-0"><div className="relative aspect-square overflow-hidden rounded-lg bg-muted"><Link href={musicPath(prefix,album.artist.slug,album.slug)} className="absolute inset-0 block">{album.coverUrl?<Image src={album.coverUrl} alt={"Capa do álbum " + album.title} fill sizes="(max-width:640px) 38vw,(max-width:1024px) 25vw,14vw" className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"/>:null}</Link><div className="absolute left-2 top-2 z-10"><MusicAlbumSave albumId={album.id} albumTitle={album.title} compact /></div><AlbumPlayButton artistSlug={album.artist.slug} albumSlug={album.slug} albumTitle={album.title} artistName={album.artist.name} coverUrl={album.coverUrl} /></div><Link href={musicPath(prefix,album.artist.slug,album.slug)} className="mt-1.5 block truncate text-[11.9px] font-semibold">{album.title}</Link><Link href={musicPath(prefix,album.artist.slug)} className="mt-0.5 block truncate text-[10.2px] text-muted-foreground hover:text-primary hover:underline">{album.artist.name}</Link></article>)}</div>
 <nav aria-label="Paginação dos álbuns" className="mt-10 flex items-center justify-between border-t border-border pt-5">{listing.hasPrevious?<Link href={href(page-1)} rel="prev" className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-border px-3 text-sm hover:bg-muted"><ChevronLeft className="size-4"/> Anterior</Link>:<span/>}<span className="text-sm tabular-nums text-muted-foreground">Página {page}</span>{listing.hasNext?<Link href={href(page+1)} rel="next" className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-border px-3 text-sm hover:bg-muted">Próxima <ChevronRight className="size-4"/></Link>:<span/>}</nav></>:<p className="rounded-xl border border-dashed p-6 text-sm text-muted-foreground">Ainda não há álbuns publicados nesta página.</p>}
 </div></main>;
}
