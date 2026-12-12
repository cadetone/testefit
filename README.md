# TesteFit

Plataforma **white label** de aulas online por assinatura: cada professor tem a
sua marca (nome, logo, slogan, público-alvo, cor, textos, categorias, programa,
planos e WhatsApp) e os alunos dele só veem o app dele.

O **StayFit60+** é a primeira marca, já configurada como marca padrão, com a
logo transparente (variantes clara/escura), as imagens da marca distribuídas
pelas telas, conta de demonstração e 4 aulas de exemplo.

> Este é um projeto **novo e separado** do anterior (`stayfit60mais`, repo
> `cadetone/stayfit60mais`, pasta local `C:\Projetos\app-60-mais`), que continua
> intacto. O TesteFit vai para uma pasta nova (`C:\Projetos\testefit`) e um
> repositório novo (`cadetone/testefit`).

## Como rodar no seu computador (Windows / VS Code)

No terminal do VS Code, dentro da pasta do projeto:

```powershell
npm.cmd install
npm.cmd run dev
```

Use `npm.cmd` (e não `npm`) porque o PowerShell pode bloquear o script
`npm.ps1` pela política de execução. Depois abra o endereço que aparecer,
normalmente `http://localhost:5173/`.

Para gerar a versão de publicação: `npm.cmd run build` (gera a pasta `dist/`).

## Contas de demonstração

| Conta | Senha | O que vê |
|---|---|---|
| `demo@stayfit60.com` | `demo123` | Aluno completo do StayFit60+ (aulas, programa, meta, planos) |
| `treino@treino.com` | `treino123` | Só a tela de treino |
| `admin@admin.com` | (a que você criar) | Administrador: cria/alterna marcas, vê aluno + professor |

Na tela de login há o botão **Entrar na demonstração** e o seletor
**Escolha o app do seu professor**, que veste a tela com a marca escolhida.

## O que tem no app

- **White label por professor:** nome, logo enviada, slogan, público-alvo, cor
  principal, textos, aviso de segurança, meta semanal, categorias próprias,
  programa, planos e WhatsApp. Professor cria a própria marca com modelos de
  categorias (60+, musculação, emagrecimento, pilates/yoga ou em branco);
  administrador cria e alterna entre marcas.
- **Paleta da marca em tudo:** em *Minha marca*, 8 paletas prontas ou ajuste de
  cor principal, secundária, fundo claro e fundo escuro (o que ficar em
  "automática" deriva da cor principal), com prévia ao vivo. Fundo, cartões,
  textos, bordas, botões, navegação, selos e calendário acompanham a paleta
  nos temas claro e escuro, com contraste legível — sem azul/preto/branco fixo
  sobrando. O tema escuro segue o visual do Muse: fundo quase-preto tingido
  pela marca, cartões um degrau acima e texto quase-branco.
- **Imagens do app editáveis:** os 7 espaços de imagem (login, tela inicial ×2,
  tela da aula, Assinatura, selo do Programa e programa vazio) aceitam imagem
  própria por marca, ocultar ou voltar à padrão, em *Minha marca > Imagens do
  app*. Marca sem imagem enviada não mostra imagem do StayFit60+. Nesta versão
  as imagens enviadas ficam no **IndexedDB** deste navegador (até 5 MB cada);
  em produção devem ir para storage (Supabase Storage/S3).
- **Excluir marca:** botão **Excluir esta marca** em *Minha marca*, com
  confirmação digitando o nome, aviso de aulas/alunos/professores, marca padrão
  protegida e retorno de quem estava nela para a marca padrão. Marca com aulas
  ou alunos tem a exclusão bloqueada.
- **Vídeo por upload:** o professor envia o arquivo (MP4/WebM/MOV até 50 MB) em
  vez de colar link do YouTube/Vimeo; o aluno assiste dentro do app, sem link
  externo. Aula antiga só com link mostra aviso para enviar o arquivo.
- **Botões de upload no padrão do app:** vídeo da aula, logo e os 7 espaços de
  *Imagens do app* usam um botão grande próprio (borda tracejada e fundo
  tingido na cor da marca, ícone de upload em círculo, formatos/tamanho
  máximo e nome + tamanho do arquivo escolhido), sem o botão nativo
  branco/cinza do navegador — bonito nos temas claro e escuro.
- **Planos por marca:** professor cria/edita/exclui/ativa planos (nome,
  descrição, preço, período mensal/trimestral/anual, benefícios); o aluno vê os
  ativos na Assinatura, com botão **Assinar**.
- **Asaas modelado, pronto para sincronizar** (ver abaixo).
- Login Entrar/Criar conta (nome, telefone/WhatsApp, data de nascimento,
  Aluno/Professor), sessão de 30 dias, erros em pt-BR, progresso por aluno,
  programa semanal com calendário, meta semanal, tema claro/escuro e A−/A+.

## Pagamento — Asaas (modelado, falta só a chave)

Assinaturas e pagamentos estão modelados por marca/aluno, com configuração por
marca (ambiente sandbox/produção + campo para colar a chave de API), botão
**Testar chave e sincronizar** com erros em pt-BR, criação de cliente e
assinatura recorrente (Pix, boleto ou cartão na fatura do Asaas) e o tratamento
do webhook de pagamento confirmado/vencido/cancelado em `src/asaas.ts`
(`applyAsaasWebhook`).

Sem a chave, **nada é cobrado**: o botão Assinar mostra aviso claro e oferece o
WhatsApp do professor.

⚠️ **Segurança — leia antes de publicar:**

- Nunca faça commit de uma chave de API do Asaas no Git, e nunca embuta a chave
  no código front-end publicado: qualquer visitante poderia lê-la.
- Nesta versão standalone a chave fica só no `localStorage` deste navegador,
  para teste em **sandbox**.
- Em produção, as chamadas ao Asaas e o **webhook precisam de um backend**
  (ex.: Supabase Edge Function ou servidor Node) que guarde a chave no servidor,
  receba o POST do Asaas e grave no banco compartilhado.

Para ativar: crie a conta no Asaas, gere a chave no ambiente sandbox, cole em
*Área do professor > Pagamento — Asaas* e clique em **Testar chave e
sincronizar**. Só depois troque para produção.

## Limitações desta versão (demonstração local)

- **Banco local por navegador:** contas, marcas, aulas, planos e progresso
  ficam no `localStorage` deste navegador. Cada aparelho tem os seus dados;
  nada sincroniza entre celular do aluno e computador do professor.
- **Vídeos e imagens no IndexedDB:** os arquivos enviados ficam guardados neste
  navegador (vídeos até 50 MB, imagens da marca até 5 MB). Em produção, devem
  ir para um serviço de vídeo (Cloudflare Stream, Bunny) ou storage (Supabase
  Storage/S3) com URL assinada/pública por marca.
- **Senha:** hash simples de demonstração. Em produção, autenticação de verdade
  no servidor (bcrypt/argon2).
- **Próximo passo de produção:** banco compartilhado (ex.: Supabase) + backend
  para Asaas/webhook + storage de vídeo. A modelagem de marcas, planos,
  assinaturas e pagamentos já está pronta para essa migração.

## Estrutura

```
public/          logo StayFit60+ (clara/escura) e imagens da marca padrão
src/
  App.tsx        telas, marca ativa, exclusão de marca, assinatura
  store.ts       banco local, seed (marca padrão + demo), sessão, papéis
  types.ts       Brand, Category, User, Lesson, Plan, Subscription, Payment…
  videoDb.ts     upload/player de vídeo via IndexedDB (50 MB)
  imageDb.ts     imagens editáveis da marca via IndexedDB (5 MB)
  theme.ts       paleta da marca derivada p/ claro+escuro com contraste
  asaas.ts       integração Asaas modelada + webhook
  components/    Auth, Student, Teacher (Minha marca/planos/Asaas), Program,
                 Shared, Controls
```
