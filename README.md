# news-service (RSS combinado + dedupe)
## Endpoints
- `GET /health` -> ping
- `GET /news` -> combina feeds de `FEEDS`. Filtros: `?q=` y `?hours=`. También `?feeds=url1,url2`.

## Local
```bash
npm i
npm start
# http://localhost:3000/health
# http://localhost:3000/news
```

## Env
- FEEDS: lista separada por comas de URLs RSS
- PORT: (opcional)

## Deploy rápido (Render/Railway)
- Build: `npm install`
- Start: `npm start`
- Vars: FEEDS
