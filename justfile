# Pata task runner

default: check

# install dependencies
install:
    bun install

# API on :8080 (needs .env for Gemini)
api:
    bun --watch server/serve.ts

# web app on :5173, proxying /api to :8080
dev:
    bun x vite

# type-check and lint
check:
    bun x tsc -b
    bun x biome check .

# format and fix lint
fix:
    bun x biome check --write .

# production build, then serve it like Docker does
start:
    bun x vite build
    bun server/serve.ts

# the judge path
up:
    docker compose up --build

# run the eval cases against Gemini (needs GEMINI_API_KEY)
eval:
    bun evals/run.ts
