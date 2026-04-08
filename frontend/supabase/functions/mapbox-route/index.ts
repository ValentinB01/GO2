import { serve } from "https://deno.land/std@0.168.0/http/server.ts"

// Cors headers pentru a putea fi apelat din React Native
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  // Răspundem la cererile de tip OPTIONS (preflight) pentru CORS
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  try {
    const { origin_lng, origin_lat, dest_lng, dest_lat } = await req.json()
    
    // Cheia sub care salvăm în Redis (ex: "route:26.1,44.4:23.6,46.7")
    const cacheKey = `route:${origin_lng},${origin_lat}:${dest_lng},${dest_lat}`
    
    // Variabile de mediu pe care le vei seta în Supabase
    const REDIS_URL = Deno.env.get('UPSTASH_REDIS_REST_URL')!
    const REDIS_TOKEN = Deno.env.get('UPSTASH_REDIS_REST_TOKEN')!
    const MAPBOX_TOKEN = Deno.env.get('MAPBOX_ACCESS_TOKEN')!

    // 1. Verificăm dacă avem deja ruta în cache-ul Redis
    const redisRes = await fetch(`${REDIS_URL}/get/${cacheKey}`, {
      headers: { Authorization: `Bearer ${REDIS_TOKEN}` }
    })
    const redisData = await redisRes.json()

    if (redisData.result) {
      // O avem în Redis! O returnăm instant.
      return new Response(redisData.result, { 
        headers: { ...corsHeaders, "Content-Type": "application/json" } 
      })
    }

    // 2. Nu o avem. Facem request-ul către Mapbox (la fel ca în Python)
    const mapboxUrl = `https://api.mapbox.com/directions/v5/mapbox/driving/${origin_lng},${origin_lat};${dest_lng},${dest_lat}?geometries=geojson&steps=true&overview=full&access_token=${MAPBOX_TOKEN}`
    
    const mapboxRes = await fetch(mapboxUrl)
    const mapboxData = await mapboxRes.json()

    if (mapboxData.code === 'Ok' && mapboxData.routes.length > 0) {
      const routeData = JSON.stringify({
        geometry: mapboxData.routes[0].geometry,
        distance: mapboxData.routes[0].distance,
        duration: mapboxData.routes[0].duration
      })

      // 3. Salvăm în Redis pentru viitor (Expiră în 30 de zile = 2592000 secunde)
      await fetch(`${REDIS_URL}/set/${cacheKey}?EX=2592000`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${REDIS_TOKEN}` },
        body: routeData
      })

      return new Response(routeData, { 
        headers: { ...corsHeaders, "Content-Type": "application/json" } 
      })
    }

    throw new Error('No route found')

  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), { 
      status: 400, 
      headers: { ...corsHeaders, "Content-Type": "application/json" } 
    })
  }
})