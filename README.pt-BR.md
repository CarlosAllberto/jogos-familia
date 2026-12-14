<div align="center">

# Jogos da Família

**Jogos para a sala de casa: a TV mostra o jogo, o celular é o controle.**

![Web](https://img.shields.io/badge/plataforma-web-black)
![React 19](https://img.shields.io/badge/React-19-61dafb)
![TypeScript](https://img.shields.io/badge/TypeScript-7-3178c6)
![Vite 8](https://img.shields.io/badge/Vite-8-646cff)
![Site estático](https://img.shields.io/badge/backend-nenhum-lightgrey)
[![Licença MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-blue)](LICENSE)

[Recursos](#recursos) • [Instalação](#instalação) • [Como usar](#como-usar) • [Publicar](#publicar) • [Como funciona](#como-funciona) • [Adicionar um jogo](#adicionar-um-jogo) • [Limitações](#limitações)

<a href="README.md">English</a> • Português

</div>

Uma pequena plataforma de jogos em família para jogar na TV, com o celular como controle. O primeiro jogo é o **Jogo da Forca**, em português, com visual de caderno rabiscado e um boneco bem feio e bem engraçado.

A TV abre o site, mostra um QR code e vira a anfitriã. O celular lê o código e conversa direto com a TV por WebRTC (PeerJS). Não tem servidor, conta nem banco de dados: é um site estático.

<p align="center">
  <img src="docs/screenshots/tv-lobby.jpg" alt="Tela da TV com o QR code preso com fita na folha do caderno e três passos para começar" width="49%">
  <img src="docs/screenshots/tv-game.jpg" alt="TV durante a rodada: o boneco em cima da cadeira, a palavra escondida e as letras já tentadas" width="49%">
</p>
<p align="center">
  <img src="docs/screenshots/phone-setup.jpg" alt="Celular escolhendo o nível e o tema" width="24%">
  <img src="docs/screenshots/phone-game.jpg" alt="Teclado do celular com as letras certas marcadas e as erradas riscadas" width="24%">
</p>

## Recursos

- **Celular como controle:** leia o QR code, escolha o tema e toque nas letras. Um celular por vez; um segundo celular recebe um aviso gentil.
- **A TV manda no jogo:** o estado fica na TV. O celular só envia ações, e toda mensagem é validada.
- **Reconecta sozinho:** se o celular bloquear ou o Wi-Fi piscar, ele volta para a mesma rodada. Se a TV recarregar, o celular avisa e pede o código novo.
- **Para a família toda:** nível criança com palavras curtas, botões grandes (56px ou mais), ícone e texto em todo botão, opção **Letras maiores** e nada de cronômetro.
- **Feito para o controle remoto:** tudo na TV funciona com as setas e o OK.
- **Reações engraçadas:** o boneco fica numa cadeira que perde uma peça a cada erro, chuta a cadeira longe quando você ganha e vira um fantasminha com asas quando você perde.
- **Sons sintetizados:** todo som é gerado na hora com a Web Audio API, então não há arquivos de áudio nem licenças para controlar. Som e volume sempre visíveis.
- **Acentos resolvidos:** tocar no A revela Á, Â, Ã e À; a palavra mantém os acentos na tela.

## Instalação

Requisitos:

- Node.js 22 ou mais novo
- npm

```bash
git clone <este repositório>
cd jogos-familia
npm install
npm run dev -- --host
```

Abra na TV ou no computador o endereço **Network** que o Vite mostra (por exemplo `http://192.168.0.10:5173`), e não `localhost`. O QR code usa o endereço que a TV abriu, então com `localhost` o celular não acharia o jogo. O celular precisa estar no mesmo Wi-Fi.

Outros scripts:

| Comando | O que faz |
| --- | --- |
| `npm test` | Roda os testes da lógica do jogo e da validação das mensagens (Vitest) |
| `npm run build` | Confere os tipos e gera o site estático em `dist/` |
| `npm run preview` | Serve o site gerado localmente |
| `npm run lint` | Roda o Oxlint |

## Como usar

| Onde | Ação | Como |
| --- | --- | --- |
| TV | Começar e ligar o som | Aperte **Começar** (<kbd>OK</kbd> no controle remoto) |
| Celular | Entrar no jogo | Leia o QR code, ou abra `/controle` e digite as 4 letras que aparecem na TV |
| Celular | Escolher quem joga e o tema | **Criança** ou **Normal**, depois um tema ou **Surpresa**, depois **Começar** |
| Celular | Chutar uma letra | Toque nela no teclado de A a Z |
| Celular | Pedir dica | **Dica**: revela uma letra e conta como um erro, uma vez por rodada |
| Celular | Chutar a palavra inteira | **Chutar palavra**, escreva, **Chutar**, confirme |
| Celular | Próxima rodada ou outro tema | **Nova rodada** ou **Trocar tema** |
| TV | Andar entre os botões | <kbd>←</kbd> <kbd>→</kbd> <kbd>↑</kbd> <kbd>↓</kbd> e <kbd>OK</kbd> |

Rotas:

- `/` é a TV.
- `/controle?sala=XXXX` é o controle no celular.
- `/teste-boneco` é uma página de laboratório para ver todas as reações e sons do boneco.

## Publicar

O site é todo estático, então qualquer hospedagem estática serve. Na Vercel:

1. Importe o repositório na Vercel. Ela reconhece o Vite: comando de build `npm run build`, pasta de saída `dist`.
2. Publique. O [`vercel.json`](vercel.json) manda todo caminho para o `index.html`, então `/controle` funciona quando aberto direto pelo QR code.

Ou pelo terminal:

```bash
npx vercel --prod
```

> [!NOTE]
> A TV e o celular se encontram pelo servidor público e gratuito de sinalização do PeerJS. Depois disso, os dados do jogo vão direto entre os dois aparelhos.

## Como funciona

```
src/
├── platform/              compartilhado por todos os jogos
│   ├── transport.ts       interface Transport, implementação com PeerJS, códigos de 4 letras
│   ├── connection.ts      useHost (TV) e useController (celular): um celular, reconexão
│   ├── game.ts            tipo GameModule: o que um jogo precisa entregar
│   ├── audio.ts           sons sintetizados, som e volume salvos no localStorage
│   ├── prefs.ts           letras maiores, Wake Lock, vibração
│   ├── ui.tsx             PaperButton, ConfirmModal, PageTurn
│   └── theme/tokens.css   cores do caderno, fontes e ajustes do AlignUI
├── games/
│   ├── index.ts           lista de jogos
│   └── forca/             forca: lógica, mensagens, tela da TV, tela do celular, boneco
├── pages/                 TvPage, ControllerPage, StickmanTest
└── components/ui/         componentes base do AlignUI (button, modal)
```

- **Duas camadas:** a plataforma cuida do código, do QR, da conexão, da reconexão, do áudio e do tema. O jogo só recebe um `link` para mandar e receber as próprias mensagens; ele nunca vê o PeerJS.
- **Lógica pura:** o [`logic.ts`](src/games/forca/logic.ts) é um reducer sem React e sem rede, por isso é todo coberto por testes.
- **Validação na entrada:** o [`messages.ts`](src/games/forca/messages.ts) confere tudo que vem do celular e descarta o que não for esperado. O celular nunca recebe a palavra secreta.
- **Estado completo, não diferenças:** a TV manda o estado público inteiro a cada mudança e sempre que o celular chega ou volta, então reconectar não precisa de tratamento especial.

## Adicionar um jogo

1. Crie `src/games/<id>/` com uma tela da TV e uma tela do celular:

   ```tsx
   // src/games/quiz/index.ts
   import type { GameModule } from '@/platform/game'
   import { TvScreen } from './TvScreen'
   import { ControllerScreen } from './ControllerScreen'

   export const quiz: GameModule = { id: 'quiz', title: 'Quiz', Tv: TvScreen, Controller: ControllerScreen }
   ```

2. Na tela da TV, guarde o estado e converse pelo `link`:
   - `link.onMessage(cb)`: mensagens do celular. Valide antes de usar.
   - `link.send(msg)`: manda o estado para o celular.
   - `link.onJoin(cb)`: o celular chegou ou voltou. Mande o estado completo aqui.
3. Na tela do celular, use `link.send(msg)` para as ações e `link.onMessage(cb)` para o estado. A última mensagem é reenviada para quem começa a ouvir, então uma tela que monta depois ainda recebe o estado.
4. Coloque o jogo em [`src/games/index.ts`](src/games/index.ts).

Use a forca como referência: [`TvScreen.tsx`](src/games/forca/TvScreen.tsx), [`ControllerScreen.tsx`](src/games/forca/ControllerScreen.tsx) e [`messages.ts`](src/games/forca/messages.ts).

## Limitações

- **Um jogo por enquanto:** ainda não há menu de jogos; a plataforma abre sempre o primeiro da lista.
- **Um celular por vez:** sem multijogador.
- **Precisa de internet:** o servidor público do PeerJS é usado para conectar, e as fontes vêm do Google Fonts. Se o servidor do PeerJS cair, a TV avisa que está sem internet para o jogo.
- **Redes restritas:** algumas redes Wi-Fi de empresa ou de visitantes bloqueiam o WebRTC entre aparelhos.
- **Sem cronômetro:** o jogo não tem modo com tempo.
- **Placar some com a TV:** vitórias e derrotas ficam na memória da TV e zeram quando a página recarrega.
