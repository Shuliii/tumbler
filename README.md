# Tumbler Studio (prototype)

Upload a photo or logo, chat with the AI, and get a print-ready wrap for a 20oz skinny tumbler.

## Run it

```
npm install                                   # once, installs frontend + backend
cp backend/.env.example backend/.env          # then put your ANTHROPIC_API_KEY in backend/.env
npm run dev                                   # API on :8787, app on http://localhost:5173
```

No key or no internet? Create `frontend/.env.local` with `VITE_MOCK_AI=true` to use the offline keyword mock.

Other commands: `npm run typecheck` (both sides), `npm run build` (frontend into `frontend/dist/`).

## Layout

```
tumbler/
├─ package.json        npm workspaces: runs frontend + backend together
├─ shared/             the contract both sides use
│  ├─ recipe.ts        the design recipe + normalizeRecipe() (validates anything an AI returns)
│  └─ api.ts           request/response shapes of POST /api/design
├─ frontend/           Vite + React + TypeScript + Three.js (the screen)
│  └─ src/ai/designer.ts   calls the backend (or the mock)
└─ backend/            Node + Express + TypeScript (holds the API key, talks to Claude)
   ├─ .env.example     settings: ANTHROPIC_API_KEY, DESIGN_MODEL, DESIGN_EFFORT, PORT
   └─ src/
      ├─ server.ts     routes, error handling
      ├─ design.ts     validates the request, calls Claude, returns { reply, recipe }
      ├─ prompt.ts     the designer instructions Claude gets
      ├─ schema.ts     forces Claude's answer into the recipe shape (structured output)
      ├─ rateLimit.ts  per-visitor request limit
      └─ config.ts     reads the environment
```

## How a chat turn works

```
browser                                   backend                          Claude
───────                                   ───────                          ──────
photo (original stays here) ─┐
small 1024px copy ───────────┼─► POST /api/design ─► validate ─► photo + chat + current recipe ─►
chat + current recipe ───────┘                                    ◄─ { reply, recipe } (JSON schema)
◄─────────────────── { reply, recipe } ◄─ normalizeRecipe()
renderer draws recipe with the ORIGINAL photo ─► 3D preview / flat view / 300 DPI PNG
```

The backend runs TypeScript directly with Node (no build step); `tsc` is only used to type-check.

## Admin page

`/admin` lists orders (mark paid, print, done). Without `ADMIN_PASSWORD` it only works on the machine
running the server; with it, staff log in with that shared password.

## Deploy (prototype, one container)

```
docker build -t ghcr.io/<you>/tumbler:0.1.0 .
docker push ghcr.io/<you>/tumbler:0.1.0

cp deploy/.env.example deploy/.env.prod        # fill in key, ADMIN_PASSWORD, SESSION_SECRET (git-ignored)
kubectl create secret generic tumbler-env --from-env-file=deploy/.env.prod
# edit the CHANGE ME lines in deploy/k8s.yaml (image, host, ingress class, TLS issuer)
kubectl apply -f deploy/k8s.yaml
```

To serve it under a path on a shared domain (e.g. `huatah.co/tumbler/`), build with
`--build-arg BASE_PATH=/tumbler` (Git Bash on Windows: prefix the command with `MSYS_NO_PATHCONV=1`,
or it rewrites `/tumbler` into a Windows path). The current test deploy lives in the `helm-DO`
repo (`tumbler/`).

The image serves the API and the built frontend on port 8787, runs as non-root with a read-only root
filesystem, and keeps orders + photos in `/data` (the PVC). It refuses to start on `0.0.0.0` without
`ADMIN_PASSWORD`. One replica only until orders move to MySQL.
