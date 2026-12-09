# Problemas do Ex5 ainda não resolvidos — CONECTA

> Referente à issue #53 — Tarefa individual de recuperação (P2, PEI V, 2026/2)
> **Autor:** Leonardo dos Santos Silva
> **Data:** 09/12/2026

## 1. Objetivo

O Ex6 informou que "a maioria" dos 7 problemas do Ex5 foi resolvida, sem dizer quais não foram. Este documento lista **explicitamente** a situação de cada um dos 7 problemas e apresenta o plano de correção dos pendentes.

## 2. Como a verificação foi feita

- Leitura do código do repositório (`server.js`, `public/pages/*.html`, `public/js/*.js`, `public/css/*.css`) e comparação com o que o Ex5 e o Ex6 declararam.
- **Limitação:** a verificação foi apenas estática (leitura de código). O sistema não foi executado com o Supabase real nem testado em celular. Itens que dependem disso estão marcados como **"não verificado em execução"**.

Legenda: ✅ resolvido · 🟡 parcial · ❌ não resolvido · ❔ não validado

## 3. Situação dos 7 problemas

| # | Problema (Ex5) | Status no Ex5 | Status no Ex6 | Situação verificada |
|---|----------------|---------------|---------------|---------------------|
| 1 | Erros de rota / links quebrados | Resolvido | Resolvido | ✅ Resolvido |
| 2 | Repositório de materiais incompleto | Resolvido | Resolvido | ✅ Resolvido no código (upload/download não verificados em execução) |
| 3 | Inconsistências no cadastro e perfil | **Não resolvido** | Citado como "ajustes gerais" | ❌ **Não resolvido** |
| 4 | Problemas nas salas de estudo | Resolvido | Resolvido | ✅ Resolvido no código (não verificado em execução) |
| 5 | Pomodoro e tarefas | Parcial | Resolvido | 🟡 **Parcial** |
| 6 | Usabilidade mobile | Sem status | Sem status | ❔ **Não validado** |
| 7 | Feedback e mensagens amadoras | Parcial | Resolvido | 🟡 **Parcial** |

**Resumo:** dos 7 problemas, **1 está não resolvido (#3)**, **2 estão parciais (#5 e #7)** e **1 não foi validado (#6)**. Apenas **3 (#1, #2, #4)** estão resolvidos no código.

## 4. Detalhamento dos pendentes

### Problema 3 — Cadastro e perfil (❌ não resolvido)

Evidências encontradas no código:

- **Cadastro sem curso e período.** `public/pages/cadastro.html` pede apenas nome, e-mail, faculdade e senha. O Ex5 apontava exatamente a ausência de curso e período.
- **Dados fixos no perfil.** `public/js/perfil.js` define `CURSO_PADRAO = 'Eng. Software • 4º P.'` e `TAGS_PADRAO`, exibidos quando o usuário não preencheu nada. É o mesmo problema de "dados genéricos" descrito no Ex5.
- **"Lembrar de mim" não funciona.** O checkbox existe em `public/pages/login.html` (`id="lembrar"`), mas `public/js/login.js` não lê esse campo.
- **O que funciona (não verificado em execução):** "Esqueceu a senha" (`resetPasswordForEmail` em `login.js`, com página `redefinir-senha`) e o salvamento das preferências de estudo e privacidade (gravadas em `user_metadata` via `perfil.js`).

### Problema 5 — Pomodoro e tarefas (🟡 parcial)

- `public/js/pomodoro.js` ainda usa `alert()` nativo ao fim do foco, ao fim da pausa e ao falhar ao salvar uma tarefa.
- O bug das "bolinhas de ciclo" zerando prematuramente **não foi confirmado nem descartado**, pois exige executar o temporizador. A lógica das bolinhas está em `pomodoro.js` (`.cycle-dots .dot`).

### Problema 6 — Usabilidade mobile (❔ não validado)

- Existem regras `@media` e o arquivo `public/css/responsive.css`, carregado em todas as páginas.
- Nem o Ex5 nem o Ex6 registram o status desse item, e não houve teste em celular real. Não é possível afirmar que está resolvido. O teste com usuários reais está atribuído ao Thiago Ferreira Maia nesta mesma issue.

### Problema 7 — Mensagens amadoras (🟡 parcial)

- Ainda há uso de `alert()` nativo (contagem de linhas por arquivo `.js`): `chat.js` (11), `perfil.js` (5), `cadastro.js` (3), `dashboard.js` (3), `materiais.js` (3), `pomodoro.js` (3) e `pwa.js` (1).
- Resta português de Portugal: `cadastro.js` usa `'A criar conta...'` (em PT-BR: "Criando conta...").
- Há um mecanismo de feedback em banner no perfil (`mostrarFeedback`), mas ele só usa o `alert()` como alternativa; as demais páginas não o aproveitam.

## 5. Plano de correção

| Prioridade | Problema | Ação | Arquivos | Esforço | Critério de pronto |
|-----------|----------|------|----------|---------|--------------------|
| 1 | 3 | Adicionar campos **curso** e **período** ao cadastro e salvar no Supabase (`alunos` e `user_metadata`) | `cadastro.html`, `cadastro.js`, tabela `alunos` | Médio | Novo usuário informa curso e período e os vê no perfil |
| 2 | 3 | Remover `CURSO_PADRAO`; exibir "Não informado" quando vazio | `perfil.js` | Pequeno | Perfil nunca mostra curso que o usuário não informou |
| 3 | 3 | Implementar "Lembrar de mim" (ex.: guardar o e-mail digitado) ou remover o checkbox | `login.html`, `login.js` | Pequeno | Checkbox tem efeito visível ou deixa de existir |
| 4 | 7 | Criar um componente único de aviso (toast/modal) e substituir todos os `alert()` | todos os `.js` listados acima | Médio | Nenhum `alert()` restante nos arquivos `.js` |
| 5 | 7 | Trocar termos de PT-PT por PT-BR (ex.: "A criar conta..." → "Criando conta...") | `cadastro.js` e demais | Pequeno | Busca por termos PT-PT retorna vazio |
| 6 | 5 | Substituir os `alert()` do Pomodoro pelo componente de aviso; testar o ciclo completo (foco → pausa → ciclos) | `pomodoro.js` | Médio | Ciclos não zeram antes do fim e todos os botões acionam ação |
| 7 | 6 | Teste real em celular (tarefa do Thiago) e correção do que for encontrado | `responsive.css` e CSS por página | Médio | Teste registrado e problemas encontrados corrigidos |
| 8 | 2 e 4 | Teste de ponta a ponta com o Supabase (upload/download de materiais; entrar, sair e buscar salas) | — | Pequeno | Roteiro executado sem erros |

## 6. Observações

- Itens dependentes de usuários reais (#6 e a validação do #3) seguem a regra da issue #53: o teste deve ser feito por pessoas reais.
- As ações de prioridade 1 a 3 ligam-se à tarefa do Nathan de Almeida Rodrigues ("implementar e testar com usuário real a correção de pelo menos um item pendente").
- Este documento deve ser atualizado conforme os itens forem corrigidos.
