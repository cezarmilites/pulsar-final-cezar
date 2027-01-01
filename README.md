# Pulsar Final

Central de estudos e rotina em React, TypeScript e Vite.

Site publicado em https://pulsar-final-cezar.vercel.app/

## Publicação

A versão publicada usa armazenamento local no navegador. A sincronização em nuvem e os serviços da plataforma de origem não estão habilitados nessa publicação.

## Desenvolvimento

Requer Node.js 22+ e pnpm.

~~~bash
pnpm install
VITE_LOCAL_ONLY=true pnpm build:static
~~~

A saída está em `dist/public`. O servidor original e a estrutura de banco estão em `server/`, `drizzle/` e `supabase/`. A versão completa depende da infraestrutura da plataforma de origem.

Em Configurações, exporte e importe backups JSON para transferir dados manualmente.
