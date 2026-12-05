import { useQuery } from '@tanstack/react-query';
import { Download, Loader2, Film, ImageOff } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import type { Guide } from './guide-editor';
export function GuideMedia({ guide, thumbnail = false }: { guide: Guide; thumbnail?: boolean }) {
  const [failed, setFailed] = useState(false);
  const url = useQuery({ queryKey: ['guide-media', guide.file_path], queryFn: async () => {
    const { data, error } = await supabase.storage.from('farm-guides').createSignedUrl(guide.file_path, 3600);
    if (error) throw new Error(error.message);
    return data.signedUrl;
  }, enabled: !(thumbnail && guide.media_type === 'video'), staleTime: 3000000 });
  if (thumbnail && guide.media_type === 'video') return <div className="aspect-video flex items-center justify-center bg-secondary text-secondary-foreground"><Film className="size-12"/></div>;
  if (url.isPending) return <div className="aspect-video bg-muted flex items-center justify-center"><Loader2 className="size-6 animate-spin"/></div>;
  if (url.isError) return <div className="aspect-video bg-muted flex items-center justify-center"><Button variant="outline" onClick={() => void url.refetch()}>Prøv igen</Button></div>;
  return <div className="space-y-3">{failed ? <div className="aspect-video bg-muted flex flex-col items-center justify-center gap-2 text-muted-foreground"><ImageOff className="size-8"/>{!thumbnail && <p className="text-sm">Telefonens filformat kan ikke vises her.</p>}</div> : guide.media_type === 'video' ? <video controls playsInline preload="metadata" src={url.data} className="w-full max-h-[55dvh] bg-muted rounded-md" onError={() => setFailed(true)}/> : <img loading="lazy" src={url.data} alt={guide.title} className={thumbnail ? 'aspect-video w-full object-cover bg-muted' : 'w-full max-h-[55dvh] object-contain rounded-md bg-muted'} onError={() => setFailed(true)}/>}
  {!thumbnail && <Button variant="outline" size="sm" asChild><a href={url.data} target="_blank" rel="noreferrer" download><Download className="size-4"/>Åbn original · {(guide.file_size / 1048576).toFixed(1)} MB</a></Button>}</div>;
}
