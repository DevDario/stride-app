# Desafios: migrar de mocks para Supabase

## Contexto

O ecrã de Desafios, o widget "Nearby Challenges" da Home e a camada de desafios do mapa usam dados fictícios (`getMockChallenges()` e `MOCK_CHALLENGES`). O botão "Accept Challenge" só faz `console.log`. As tabelas `challenges`, `challenge_participants` e `challenge_placements` já existem no Supabase, com RLS e triggers, mas estão vazias e nenhuma parte da app as lê. Sem isto não é possível testar desafios com dados reais.

Além disso, a coluna `challenges.route` é `geography`. Através da API (PostgREST) chega como EWKB hexadecimal, que a app não consegue desenhar sem uma biblioteca de geometria. A base de dados tem de expor a rota num formato legível.

## Objectivo

Os três pontos de entrada dos desafios (ecrã, widget da Home e mapa) passam a ler do Supabase, e o utilizador consegue aderir a um desafio e sair dele. Não fica nenhum mock de desafios no código.

## Requisitos

1. Uma view `challenge_feed` (via migration) expõe cada desafio visível com estado, rota em GeoJSON, nome da área, handle do criador e se o utilizador actual aderiu.
2. Um módulo de dados `src/services/supabase/challenges.ts` lista desafios, carrega a classificação de um desafio e permite aderir e sair. As linhas da base de dados são convertidas para os tipos de UI existentes.
3. O ecrã de Desafios usa dados reais, incluindo os filtros (all, nearby, ending soon, most popular, my created), o destaque `is_featured` e o detalhe com o "Top Runners" real.
4. "Accept Challenge" adere ao desafio (mutation com invalidação da cache). Quem já aderiu vê "Leave Challenge". Desafios futuros ou terminados não permitem adesão, como a RLS já impõe.
5. O widget "Nearby Challenges" e a camada de desafios do mapa usam a mesma fonte de dados.
6. Estados de carregamento, erro e vazio tratados em todos os pontos, conforme a regra de empty state.
7. A UI segue o Figma `stride-app-board` pixel perfect.
8. Dados de teste (2 ou 3 desafios em Luanda) inseridos no projecto remoto, com autorização prévia.

## Critérios de aceitação

1. Com a conta de teste no iPhone, o ecrã de Desafios mostra os desafios do Supabase, e não os mocks.
2. Aderir a um desafio actualiza o número de participantes e o botão passa a "Leave Challenge". Sair reverte as duas coisas. Os dois estados persistem depois de reiniciar a app.
3. Sem desafios na base de dados, ecrã, widget e mapa mostram o empty state em vez de ecrã em branco.
4. O filtro "Nearby" ordena por distância à localização real do utilizador. Sem localização, mostra os desafios sem distância.
5. `pnpm lint`, `pnpm tsc --noEmit` e `pnpm test` passam. Não fica nenhuma referência a `getMockChallenges` nem a `apiClient` nos desafios.
6. Os advisors de segurança do Supabase não acusam avisos novos.

## Notas técnicas

**Implementação** (fases; paragem e relatório no fim de cada uma):

- **Fase 1: base de dados.** Migration `challenge_feed`: view com `security_invoker`, `st_asgeojson(route)`, `areas.name`, `profiles.handle` e `exists(...)` do participante actual via `current_user_id()`. Depois regenerar os tipos (`pnpm db:types`) e inserir os dados de teste, com aprovação prévia.
- **Fase 2: camada de dados.** `src/services/supabase/challenges.ts` (`listChallengeFeed`, `listChallengeLeaderboard`, `joinChallenge`, `leaveChallenge`) e mappers puros da linha para `Challenge` (metros para km, segundos para `hh:mm:ss`, GeoJSON para `[lng, lat][]`). Sem testes unitários dos mappers: a cobertura vem dos testes de integração da Fase 3.
- **Fase 3: ecrã de Desafios.** `useChallenges` com o fetcher real, sem `placeholderData`. Hooks `useChallengeLeaderboard` e `useJoinChallenge`/`useLeaveChallenge`. O view model trata adesão, saída, erros (toast) e o estado do botão. Badge de estado correcto (active, upcoming, completed). `queryKey` com o id do utilizador (o `is_joined` depende de quem está autenticado). Teste de integração do ecrã (view model e hooks reais, só o Supabase simulado) e fluxo Maestro de aderir/sair. UI segue estritamente o `design.md`.
- **Fase 4: widget da Home e mapa.** `NearbyChallenges` e `useChallengesData` (mapa) passam a derivar da mesma query. A distância é calculada no cliente a partir do primeiro ponto da rota e de `useLocationStore`. Remove os mocks restantes.
- **Fase 5: alinhamento com o Figma** (`stride-app-board`, pixel perfect). Ecrã de Desafios (frame `challenges`), folha de detalhe (`map-bottom-sheet`), cartões da Home (`home`) e marcadores do mapa (`map-challenges-overlay`). Verde da marca `#43917F` em toda a app (tokens), estados do `Button` do Figma (default, faded, outline, disabled) e filtro "My Created".
- **Fase 6: organização e PR.** Limpeza, lint, typecheck, testes, docs (`AGENTS.md`, `PLAN.md`) e abertura do PR.

**Dependências:** nenhuma nova. Usa `@supabase/supabase-js`, `@tanstack/react-query` e os tipos gerados.

**Pull Request:** `feat/challenges-supabase` → `style/onboarding-and-auth-pages`. O branch base é o ramo de integração Supabase, ainda não fundido em `main` (143 commits à frente); assim o diff do PR contém só esta tarefa.

**Ambiente:** Expo Go no iPhone 12 mini, projecto Supabase `stride-app` (`rmlscvcuhcrqgihsqvwo`, produção, única instância), autenticação Clerk.

**Referências:** Figma `stride-app-board` (https://www.figma.com/design/rRx1xCEnCVsYMd6lxoL9th/stride-app-board), `AGENTS.md` (Backend (Supabase), Schema rules, Migration status), `supabase/migrations/20261206000000_baseline_schema.sql`, `docs/SCHEMA.md`, `docs/SUPABASE_MIGRATION.md`.

## Definition of Done

- [ ] Implementação concluída
- [ ] Testes realizados
- [ ] Code review aprovado
- [ ] Sem erros críticos
- [ ] Documentação actualizada, quando aplicável
