# Vigília de MVP · Midgard Eternal

Programa grátis pra Windows que marca a hora dos MVPs do **Midgard Eternal** e avisa quando eles vão nascer. Também tem database, farm de zeny, relíquias e as novidades do servidor.

## [⬇️ BAIXAR O INSTALADOR](https://github.com/GuilhermeHSx/ragmidgard-mvpvigilia/raw/main/Vigilia-de-MVP-Instalador.exe)

![Tela da Vigília de MVP](docs/tela.png)

## Como instalar

Precisa de **Windows 10 ou 11 de 64 bits** e do **Microsoft Edge**, que já vem no Windows. Não precisa instalar mais nada.

1. Clique em **BAIXAR O INSTALADOR** aqui em cima (90 MB).
2. Abra o arquivo `Vigilia-de-MVP-Instalador.exe`.
3. Se aparecer a tela azul **"O Windows protegeu o computador"**, clique em **Mais informações** e depois em **Executar assim mesmo**. Ela aparece porque o programa não tem assinatura digital paga. O código está todo aqui, se você quiser conferir.
4. Clique em **Instalar** e espere alguns segundos.

O programa abre sozinho e cria um atalho na área de trabalho. Não pede senha de administrador.

## Como usar

### Marcar um MVP
1. Clique no MVP na lista, ou procure pelo nome na busca.
2. Clique em **Registrar morte**.
3. Escolha o mapa e a hora. Se você achou o túmulo, use **Hora do túmulo**.
4. Clique em **Registrar**. Ele vai pra **Lápides**, com o tempo que falta.

O aviso chega antes de ele nascer e na hora em que pode nascer. Pra mudar quantos minutos antes, abra **Ajustes**.

### O que tem em cada parte

| Parte | Pra que serve |
|---|---|
| **Vigília de MVP** | Horários, elemento fraco, carta e drops de cada MVP e miniboss |
| **Database** | Equipamentos, cartas, monstros e pets |
| **Farm de zeny** | Mapas que mais rendem vendendo os drops no NPC |
| **Relíquias** | Materiais de cada relíquia e quem dropa |
| **Novidades** | Notas de atualização do servidor |
| **Bônus de drop e EXP** | Goma, Chicle, Manual, Mega Reborn e Raça do Dia |
| **Histórico** | Suas mortes registradas, com backup |

### Primeiros ajustes
- **Ligar junto com o Windows:** em Ajustes. Assim você não perde aviso.
- **Teu arsenal:** em Ajustes. Coloque o que você usa em cada elemento, e o programa mostra a melhor opção contra cada monstro.
- **Dano por segundo:** na aba Farm. Os valores que vêm são só um exemplo; coloque os seus.

### Fechar o programa
No **X**, a janela fecha, mas ele continua **perto do relógio** avisando dos MVPs. Pra desligar de vez, clique com o botão direito no ícone e escolha **Sair da Vigília**.

## Ele se atualiza sozinho?

**Os dados do jogo, sim, uma vez por dia**, direto do site do Midgard. Basta o programa estar aberto (pode ser só perto do relógio) e com internet. Leva alguns minutos e dá pra continuar usando. Se quiser na hora: **Ajustes > Atualizar agora**.

| Atualiza sozinho | Não atualiza sozinho |
|---|---|
| MVPs, minibosses e monstros novos | Tempo de nascimento dos MVPs |
| Drops, chances, HP, EXP e mapas | Nome dos mapas novos (aparece só o código) |
| Equipamentos, cartas e itens novos | Preços da loja da Batalha Campal |
| Pets, relíquias e preços de NPC | O programa em si (botões e telas) |
| Notas de atualização do servidor | |

- **Tempo de MVP errado?** Dá pra corrigir na ficha dele.
- **Item antigo que mudou de efeito** pode levar algumas semanas pra aparecer, porque o programa revisa os itens aos poucos.
- **Se o site do Midgard mudar muito**, a atualização pode parar. O programa avisa e continua com os últimos dados que baixou.

## Dúvidas comuns

**Isso é permitido? Mexe no jogo?**
O programa não lê a memória, não mexe em nenhum arquivo do jogo e não joga por você. Você registra as mortes na mão, e ele só consulta o site.

**Meus registros vão pra algum lugar?**
Não. Tudo fica no seu PC. Por isso cada pessoa tem a própria lista: ela não é compartilhada com o clã.

**Os avisos não aparecem.**
Veja se o ícone está perto do relógio e se o **Não incomodar** do Windows está desligado. Em Ajustes tem o botão **Testar aviso**.

**O antivírus reclamou.**
Pode acontecer com programa sem assinatura digital. Baixe só por esta página. Se ficar na dúvida, não instale.

**Troquei de PC. Como levo meus registros?**
Em **Histórico > Exportar backup** no PC antigo e **Importar backup** no novo.

**Como desinstalo?**
Configurações do Windows > Aplicativos > **Vigília de MVP** > Desinstalar. Isso apaga também seus registros, então exporte o backup antes, se quiser guardar.

## Pra quem programa

Feito em Node.js, sem dependências. Os dados pessoais ficam em `state.json`, fora do repositório.

```bash
node server.js            # abre em http://localhost:7171
node build/atualizar.js   # atualiza os dados pelo site
powershell -ExecutionPolicy Bypass -File installer/montar.ps1   # gera o instalador em dist/
```

O projeto é entregue como está, sem suporte garantido. Quem quiser continuar pode fazer um fork.

---

Projeto de fã, sem ligação com o Midgard Eternal ou com a Gravity. Ragnarok Online é marca da Gravity Co., Ltd. Dados do site do Midgard Eternal; imagens de monstros e itens do RateMyServer e do Divine Pride.
