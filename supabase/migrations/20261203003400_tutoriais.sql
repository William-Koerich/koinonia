-- Vídeos tutoriais do app (/app/tutoriais): bucket público só de leitura.
-- Os arquivos são enviados com a chave de serviço; ninguém envia pelo app.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('koinonia-tutoriais', 'koinonia-tutoriais', true, 31457280, array['video/mp4', 'image/jpeg'])
on conflict (id) do nothing;
