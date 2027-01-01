# Requisitos — Pulsa 2.0 (para Cezar)

## Objetivo
Evoluir o Pulsar 1.0 (Next.js/Prisma) e o Pulsa 2.0 atual (HTML/CSS/JS) para uma plataforma premium única de estudos de programação, produtividade, organização e memória. Mesma essência, tudo melhor: código, fontes, cores, imagens e conteúdo.

## Funcionalidades exigidas e entregues
1. **Dashboard** — saudação "Olá, Cezar", XP/nível, sequência, tempo hoje/semana, meta anual, curso atual, próxima aula ao vivo, Pomodoro, hidratação, tarefas pendentes, metas, gráficos, conquistas, busca global, check-in diário e desafio de 100 dias.
2. **Cursos e trilhas** — Alura, FIAP, Microsoft Learn e outras; nome, instituição, linguagem, dificuldade, link, módulos/aulas com progresso, resumos, exemplos de código com botão copiar, glossário, erros comuns e status.
3. **Kanban** — arrastar e soltar entre Ideias, A fazer, Estudando, Em prática, Revisar e Concluído; descrição, prioridade, prazo, tags, checklist e curso relacionado. No mobile, seletor de coluna substitui o arraste.
4. **Fluxogramas** — nós arrastáveis (início, processo, decisão, fim), conexões clicáveis, edição de texto/cor, zoom, desfazer/refazer, salvamento automático e exportação JSON.
5. **Pomodoro avançado** — iniciar/pausar/retomar/reiniciar, ±tempo, editar minutos e segundos, presets 25/5 e 50/10, cronômetro livre, vínculo com curso, histórico, notificação ao terminar e timer flutuante entre telas.
6. **Memória** — flashcards, revisão espaçada, fila diária, dificuldade, histórico de acertos, revisão rápida de 5 minutos e criação a partir de notas (linhas `frente;verso`).
7. **Saúde e hidratação** — idade, altura, peso, sexo/fórmula, atividade e déficit editáveis; estimativa de Mifflin–St Jeor com limitações explicadas (basal ≠ gasto total; emagrecimento exige acompanhamento profissional); planejamento de água independente (30 ml/kg ajustável); botões +100/+200/+250/+500 ml, personalizado, retirar, desfazer, reservatório animado e histórico.
8. **Agenda** — visões mensal, semanal e diária; aulas ao vivo, provas, entregas, workshops e sessões; lembretes de 1 dia/1 hora/30 min/15 min/personalizado; notificações no app e exportação `.ics` com alarme.
9. **Metas** — diárias, semanais, mensais e anuais com progresso e etapas.
10. **Projetos e conhecimento** — portfólio com tecnologias, demo, GitHub e aprendizados; exercícios com dicas/soluções expansíveis; cheat sheets; glossário; diário de bugs; notas com código.
11. **Gamificação** — XP, níveis, conquistas, sequência diária, desafio de 100 dias, recompensas por ação e calendário de consistência.
12. **Dados** — persistência local imediata + backup no servidor gerenciado; exportar/importar JSON; indicador de salvamento; tratamento de falha de conexão. Supabase/Vercel documentados como próximos passos com SQL pronto (dependem das credenciais do usuário).
13. **Mobile/PWA** — instalável, navegação por toque, offline após a primeira visita, responsivo em Windows, Android, iPhone e tablets.
14. **Qualidade** — botões funcionais, formulários validados, navegação por teclado nos controles principais, estados vazios úteis, erros tratados, testes da lógica, README completo e guia de publicação.

## Fora do escopo automático (depende do usuário)
- Ligar o Supabase real (exige URL + chave anon do projeto dele) e publicar na Vercel dele (exige conta/GitHub dele). A publicação gerenciada desta plataforma fica disponível pelo botão Publicar.

## Rodada 2027-01-01 — correções e novos campos
- Marca visível é **Pulsar** (não "Pulsa"). Identidade da referência joinpulsar.app: fundo quase preto #080716, roxo suave, verde-menta #34d399.
- Logo nova, intuitiva e chamativa (substituir a orbital reprovada): coração/pulso com anel, estilo botão +1 da referência.
- Cezar começou HOJE: dados de demonstração retroativos removidos — sem checkins/study falsos, xp começa em 0, desafio de 100 dias começa hoje, gráfico só a partir de hoje. Estados já salvos com dados demo devem ser limpos com segurança quando forem só demonstração.
- Pulso diário: som ao registrar (WebAudio, sem arquivo) + botão para excluir/desfazer o pulso do dia (remove checkin de hoje e os +20 XP).
- "Como você está hoje?": humor/motivação diária salvo por data (inspirado no Pulsar 1.0).
- Recompensas por sequência (marcos 7/30/50/100 dias) visíveis no Dashboard, estilo ranking/qualificação do 1.0.
- Foco em 3 abas como na referência: **Cronômetro** (crescente), **Pomodoro** (ritmos 25/5, 50/10 e Ajustar manual, barra de blocos) e **Manual** (registrar minutos estudados manualmente).
- Novo campo **Contas**: dashboard financeiro (total pendente, atrasado, pago no mês, próximo vencimento) com nome, valor, vencimento, status, categoria, recorrente, emoji. Estrutura flexível — Cezar vai mandar a planilha dele (contas/sonhos/metas) para adaptar colunas depois.
- Novo campo **Compras** ("coisas a comprar"): o que é, quanto custa, estado (tenho / quero comprar / pensando / comprado), emoji do item escolhido pelo usuário e cor do card.
- Tudo animado e intuitivo nas cores da referência.

## Rodada 2027-01-01 (planilha + dragão + ranking + animação)
- Planilha do Cezar lida (Google Sheets export CSV): "Mural dos Sonhos — Visão 2027–2030". Alvo de renda R$ 1.570/mês para sustentar faculdade de R$ 780; sonhos (reserva, liberdade financeira, viajar) e metas (Engenharia de Software, Stack Pulsar) adaptados ao campo Contas como itens kind sonho/meta com objetivo/guardado/progresso; renda mensal editável com % do alvo e sobra após contas.
- Logo nova: dragão roxo animado (asas batendo, chama, cauda) no lugar do coração reprovado.
- Site muito mais animado: dragãozinho voando pela tela, estrelas cadentes, planetas com anel girando, entrada em cascata dos cards, respeitando movimento reduzido.
- Novo campo Ranking (/ranking): nível/XP, sequência, próximo marco, classificação por progresso real (XP, pulsos, estudo, aulas, flashcards, hidratação, desafio 100 dias, metas, contas pagas) e recompensas 7/30/50/100 dias.
- Configurações: botões Exportar/Importar backup destacados (já existiam, agora visíveis com destaque).
