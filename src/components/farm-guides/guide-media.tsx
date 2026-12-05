import { useQuery } from '@tanstack/react-query';
import { Download, Loader2, Film, ImageOff, BookOpenText } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import type { Guide } from './guide-editor';
export function GuideMedia({ guide, thumbnail = false }: { guide: Guide; thumbnail?: boolean }) {
  const [failed, setFailed] = useState(false);
  const filePath = guide.file_path;
  const url = useQuery({ queryKey: ['guide-media', filePath], queryFn: async () => {
    if (!filePath) throw new Error('Vejledningen har intet medie.');
    const { data, error } = await supabase.storage.from('farm-guides').createSignedUrl(filePath, 3600);
    if (error) throw new Error(error.message);
    return data.signedUrl;
  }, enabled: Boolean(filePath) && !(thumbnail && guide.media_type === 'video'), staleTime: 3000000 });
  if (!filePath) return thumbnail ? <div className="aspect-video flex items-center justify-center bg-secondary text-secondary-foreground"><BookOpenText className="size-12"/></div> : null;
  if (thumbnail && guide.media_type === 'video') return <div className="aspect-video flex items-center justify-center bg-secondary text-secondary-foreground"><Film className="size-12"/></div>;
  if (url.isPending) return <div className="aspect-video bg-muted flex items-center justify-center"><Loader2 className="size-6 animate-spin"/></div>;
  if (url.isError) return <div className="aspect-video bg-muted flex items-center justify-center"><Button variant="outline" onClick={() => void url.refetch()}>Prøv igen</Button></div>;
  return <div className="space-y-3">{failed ? <div className="aspect-video bg-muted flex flex-col items-center justify-center gap-2 text-muted-foreground"><ImageOff className="size-8"/>{!thumbnail && <p className="text-sm">Telefonens filformat kan ikke vises her.</p>}</div> : guide.media_type === 'video' ? <video controls playsInline preload="metadata" src={url.data} className="w-full max-h-[55dvh] bg-muted rounded-md" onError={() => setFailed(true)}/> : <img loading="lazy" src={url.data} alt={guide.title} className={thumbnail ? 'aspect-video w-full object-cover bg-muted' : 'w-full max-h-[55dvh] object-contain rounded-md bg-muted'} onError={() => setFailed(true)}/>}
  {!thumbnail && <Button variant="outline" size="sm" asChild><a href={url.data} target="_blank" rel="noreferrer" download><Download className="size-4"/>Åbn original · {((guide.file_size ?? 0) / 1048576).toFixed(1)} MB</a></Button>}</div>;
}
