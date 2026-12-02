import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { listMusicAlbumsPage } from "@/lib/music/repository";
import { getMusicPathPrefix, musicPath } from "@/lib/music/paths";
import { MusicAlbumSave } from "@/components/music/music-account-features";
import { AlbumPlayButton } from "@/components/music/album-play-button";
type PageProps={searchParams:Promise<{page?:string}>};
export const metadata:Metadata={title:"Todos os √°lbuns | Kivai M√∫sica",description:"Explore todos os √°lbuns publicados no Kivai M√∫sica, dos lan√ßamentos mais recentes aos anteriores.",alternates:{canonical:"/musica/lancamentos"}};
export default async function MusicReleasesPage({searchParams}:PageProps){
 const params=await searchParams,raw=Number.parseInt(params.page??"1",10),page=Number.isFinite(raw)?Math.max(1,raw):1;
 const [listing,prefix]=await Promise.all([listMusicAlbumsPage(page,30),getMusicPathPrefix()]);
 const base=musicPath(prefix,"lancamentos"),href=(n:number)=>n===1?base:`${base}?page=${n}`;
 return <main className="min-h-screen bg-background px-4 pb-28 pt-24 text-foreground sm:px-6 sm:pt-20"><div className="mx-auto max-w-6xl">
 <Link href={prefix||"/"} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ChevronLeft className="size-4"/> Voltar para m√∫sicas</Link>
 <header className="mb-7 mt-5"><p className="text-xs font-semibold upp∂ªßq´^