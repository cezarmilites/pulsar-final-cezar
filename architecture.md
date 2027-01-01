# Arquitetura — Pulsa 2.0

## Decisões de stack

- **React 19 + TypeScript + Vite + Tailwind CSS 4** (starter web-db-user gerenciado): base estável, tipada e publicável. Next.js foi avaliado, mas o starter gerenciado com servidor tRPC/Drizzle já entregaPreview, deploy e banco sem custo extra de migração; o código fica organizado por funcionalidade para uma migração futura ser simples.
- **Motion via framer-motion** (já no starter) para microinterações e entradas.
- **Recharts** para gráficos animados (já instalado).
- **Drizzle ORM + MySQL gerenciado** no servidor para backup em nuvem do estado; **localStorage** como fonte primária instantânea/offline. Assim o app funciona mesmo sem conexão e sincroniza quando possível.
- **Supabase**: documentado como destino futuro (`supabase/schema.sql` + guia em `docs/SUPABASE_E_VERCEL.md`). Não foi ligado porque exige as chaves do projeto do usuário; nenhum custo novo é assumido.
- **PWA**: `manifest.webmanifest` + service worker em `client/public/sw.js`, instalável no celular.
- **Testes**: Vitest sobre a lógica pura em `shared/pulsa.ts` (arquivo `server/pulsa.test.ts`). Playwright fica como próximo passo documentado (não inventado como concluído).

## Estrutura

- `shared/pulsa.ts` — tipos + regras puras (XP/nível, sequência, energia Mifflin–St Jeor, água, revisão espaçada, relógio).
- `client/src/lib/store.tsx` — contexto de estado: seed inicial, persistência local, backup no servidor, timer global.
- `client/src/features/*` — módulos por funcionalidade: Dashboard, Cursos, Kanban, Fluxogramas, Foco (Pomodoro + Flashcards), Vida (saúde, agenda, metas), Biblioteca, Configurações.
- `server/routers.ts` — `pulsa.getState` / `pulsa.saveState` (blob JSON por dispositivo) sobre a tabela `pulsa_states`.
- `client/public/` — manifesto PWA, service worker, ícone, rotas do preview.

## Design

- **Design Movement**: "central de estudos espacial" — fundo escuro profundo, estrelas animadas em canvas, órbitas SVG, vidro com brilho suave.
- **Core Principles**: foco imediato (o próximo passo sempre visível); progresso visível em tudo; densidade calma com hierarquia clara; movimento com propósito (respeitando `prefers-reduced-motion` e um interruptor manual).
- **Color Philosophy**: roxo elétrico (#8b5cf6) como cor da marca, azul-ciano (#22d3ee) para ação/progresso e magenta (#e879f9) para destaques/conquistas — energia de nebulosa sem perder leitura.
- **Layout Paradigm**: trilho lateral fixo no desktop (órbita vertical), barra inferior no mobile, conteúdo em trilhas assimétricas de cards.
- **Signature Elements**: céu de estrelas animado; anéis orbitais com planetas em SVG; reservatório de água animado; calendário de consistência como "mapa de órbitas".
- **Interaction Philosophy**: tudo responde na hora — arrastar, girar, copiar, pausar — com feedback em toast e estado de salvamento sempre visível.
- **Animation**: entradas suaves escalonadas, brilho pulsante no timer, ondas no reservatório; desligáveis em Configurações.
- **Typography System**: Sora (títulos), Inter (texto) e JetBrains Mono (código/relógio); Orbitron apenas no logotipo/números grandes.
- **Brand Essence**: "Sua central pessoal de estudos de programação" — direto, motivador, sem ruído.
- **Wordmark & Logo**: anel orbital com planeta e pulso (batimento) integrado; nome "PULSA 2.0".
- **Signature Brand Color**: roxo elétrico `#8b5cf6`.
