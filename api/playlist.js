// Función de servidor (Vercel): lee la lista de canciones de un link público de Spotify.
// Uso: /api/playlist?type=playlist&id=XXXXXXXXXXXXXXXXXXXXXX
module.exports = async (req, res) => {
  const { id = '', type = 'playlist' } = req.query || {};
  if (!/^[A-Za-z0-9]{22}$/.test(id) || !['playlist', 'album'].includes(type)) {
    return res.status(400).json({ error: 'Enlace no válido' });
  }
  try {
    const r = await fetch(`https://open.spotify.com/embed/${type}/${id}`, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
        'Accept-Language': 'es-ES,es;q=0.9'
      }
    });
    if (!r.ok) {
      return res.status(r.status === 404 ? 404 : 502).json({
        error: r.status === 404 ? 'Esa lista no existe o no es pública.' : `Spotify no ha respondido (${r.status}).`
      });
    }
    const html = await r.text();
    const m = html.match(/<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/);
    if (!m) return res.status(502).json({ error: 'No se pudo leer la lista: puede que Spotify haya cambiado su página.' });
    const e = JSON.parse(m[1])?.props?.pageProps?.state?.data?.entity;
    if (!e || !Array.isArray(e.trackList)) return res.status(404).json({ error: 'No se han encontrado canciones. ¿Es pública?' });
    const tracks = e.trackList
      .filter(t => t && typeof t.uri === 'string' && t.uri.startsWith('spotify:track:') && t.isPlayable !== false)
      .map(t => ({ uri: t.uri, title: String(t.title || ''), artist: String(t.subtitle || ''), dur: Number(t.duration) || 0 }));
    const cover = e.coverArt?.sources?.[0]?.url || '';
    res.setHeader('Cache-Control', 's-maxage=600, stale-while-revalidate=3600');
    return res.status(200).json({ name: e.name || e.title || '', cover, tracks, capped: e.trackList.length >= 100 });
  } catch (err) {
    return res.status(500).json({ error: 'Error leyendo Spotify.' });
  }
};
