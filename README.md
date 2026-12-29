# Boavista SAF Base

Sistema único: Relação de Jogo + QTS + responsáveis, avaliações e recados.
TanStack Start (React) · Postgres na Neon · hospedagem na Vercel.

## Publicar (primeira vez)

Precisa de Node 22 ou mais novo, VS Code, conta no GitHub e na Vercel.

1. Abra a pasta no VS Code e, no terminal: `npm install`
2. Suba o projeto para um repositório **privado** no GitHub.
3. Na Vercel: **Add New → Project** e importe o repositório.
4. No projeto: **Storage → criar banco → Neon**. Se houver a opção, escolha a região São Paulo.
   A Vercel cria a variável `DATABASE_URL` sozinha.
5. Copie `.env.example` para `.env.local` e cole nele a `DATABASE_URL` (e a `DATABASE_URL_UNPOOLED`, se existir).
   Defina `ADMIN_USER` e `ADMIN_PASSWORD` (mínimo 8 caracteres, uma senha nova).
6. No terminal: `npm run db:setup` (cria as tabelas e o primeiro acesso da coordenação).
7. Apague `ADMIN_PASSWORD` do `.env.local`.
8. Na Vercel, faça **Redeploy**.

Para rodar no seu computador: `npm run dev`.

## Primeiros passos dentro do sistema

1. **Atletas:** cadastre e coloque cada um na categoria.
2. **Usuários:** crie professores (com uma ou mais categorias) e responsáveis (vinculados aos atletas).
3. **Critérios:** já vêm Técnico, Tático, Físico e Comportamento; ajuste como quiser.
4. **Comissão Técnica, Competições e Cadastros do QTS:** preencha o que usar nos documentos.

## Quem pode o quê

| | Coordenação | Professor | Responsável |
|---|---|---|---|
| Atletas | tudo | vê os da categoria | vê os vinculados |
| Relações e relatórios | tudo | cria e edita na categoria | — |
| Avaliações | tudo | dá notas na categoria | vê as dos seus atletas |
| Relacionado x jogos | todos | categoria | seus atletas |
| Recados | todos, turma ou individual | turma ou individual da categoria | só lê |
| QTS | cria e edita | só vê | só vê |
| Pré-súmula, usuários, cadastros | sim | — | — |

As permissões são aplicadas pelo próprio banco (`db/schema.sql`), não só pelas telas.
Para testá-las em um banco de teste: `DATABASE_URL=... node db/test-permissions.mjs`.

"Jogos" na estatística são as relações da categoria do atleta com data até hoje.
Relação sem data não entra na conta.

## Cuidados

- Nunca envie `.env.local` ao GitHub (já está no `.gitignore`).
- `db:setup` só cria o banco do zero. Mudanças futuras nas tabelas precisam de um script de alteração.
- O sistema guarda dados de crianças (RG, nascimento). Dê acesso só a quem precisa e desative quem sair.
