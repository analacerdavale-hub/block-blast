// Configurações gerais do jogo Escurinha
const TOTAL_RODADAS = 10;
const PONTOS_POR_ACERTO = 10;

// Formatos possíveis para as peças (coordenadas [linha, coluna] em uma grade 3x3)
const FORMATOS_PECAS = [
  { nome: "Linha de 2", celulas: [[0, 0], [0, 1]] },
  { nome: "Coluna de 2", celulas: [[0, 0], [1, 0]] },
  { nome: "L pequeno", celulas: [[0, 0], [1, 0], [1, 1]] },
  { nome: "L invertido", celulas: [[0, 1], [1, 0], [1, 1]] },
  { nome: "Linha de 3", celulas: [[0, 0], [0, 1], [0, 2]] },
  { nome: "Coluna de 3", celulas: [[0, 0], [1, 0], [2, 0]] },
  { nome: "Quadrado 2x2", celulas: [[0, 0], [0, 1], [1, 0], [1, 1]] },
  { nome: "T pequeno", celulas: [[0, 0], [0, 1], [0, 2], [1, 1]] }
];

// Estado atual da partida
let rodadaAtual = 1;
let pontos = 0;
let tempoInicioPartida = 0;
let cronometroMemorizacao = null;
let intervaloBarra = null;
let faseAtual = "inicio"; // "inicio", "memorizando", "escuro", "feedback", "fim"
let desafioAtual = null;

// Referências dos elementos da tela
const telaInicio = document.getElementById("tela-inicio");
const telaJogo = document.getElementById("tela-jogo");
const telaFim = document.getElementById("tela-fim");

const textoRodada = document.getElementById("texto-rodada");
const textoPontos = document.getElementById("texto-pontos");
const textoFase = document.getElementById("texto-fase");

const textoInstrucao = document.getElementById("texto-instrucao");
const visorConta = document.getElementById("visor-conta");
const barraTempo = document.getElementById("barra-tempo");
const tabuleiroEl = document.getElementById("tabuleiro");
const rotuloPecas = document.getElementById("rotulo-pecas");
const listaPecasEl = document.getElementById("lista-pecas");

const caixaFeedback = document.getElementById("caixa-feedback");
const textoFeedback = document.getElementById("texto-feedback");
const btnContinuar = document.getElementById("btn-continuar");

const btnTema = document.getElementById("btn-tema");
const btnIniciar = document.getElementById("btn-iniciar");
const btnJogarNovamente = document.getElementById("btn-jogar-novamente");

// --- INTEGRAÇÃO COM O PORTAL (Contrato obrigatório) ---

function avisarPortalPronto() {
  window.parent.postMessage({ type: "vrgame:ready" }, "*");
}

function avisarPortalTamanho() {
  const altura = document.documentElement.scrollHeight;
  window.parent.postMessage({ type: "vrgame:resize", height: altura }, "*");
}

function avisarPortalFim(tempoTotalMs) {
  window.parent.postMessage(
    {
      type: "vrgame:finish",
      score: pontos,
      maxScore: TOTAL_RODADAS * PONTOS_POR_ACERTO,
      timeMs: tempoTotalMs,
      detail: { jogo: "escurinha" }
    },
    "*"
  );
}

// Escutar mensagens de tema e tela cheia enviadas pelo portal
window.addEventListener("message", (evento) => {
  const dados = evento.data;
  if (!dados || typeof dados !== "object") return;

  if (dados.type === "vrgame:theme") {
    if (dados.theme === "dark") {
      document.body.classList.add("tema-escuro");
    } else if (dados.theme === "light") {
      document.body.classList.remove("tema-escuro");
    }
    avisarPortalTamanho();
  }

  if (dados.type === "vrgame:fullscreen") {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else {
      document.documentElement.requestFullscreen().catch(() => {});
    }
  }
});

// Avisar o portal sempre que a janela mudar de tamanho
window.addEventListener("resize", avisarPortalTamanho);

// --- CONTROLE DE TEMA E BOTÕES PRINCIPAIS ---

btnTema.addEventListener("click", () => {
  document.body.classList.toggle("tema-escuro");
  avisarPortalTamanho();
});

btnIniciar.addEventListener("click", iniciarJogo);
btnJogarNovamente.addEventListener("click", iniciarJogo);

btnContinuar.addEventListener("click", () => {
  if (desafioAtual && desafioAtual.acertouUltima) {
    if (rodadaAtual >= TOTAL_RODADAS) {
      finalizarJogo();
    } else {
      rodadaAtual++;
      prepararRodada();
    }
  } else {
    // Se errou, recomeça a mesma rodada com peças e números novos!
    prepararRodada();
  }
});

// --- LÓGICA DO JOGO ---

function iniciarJogo() {
  rodadaAtual = 1;
  pontos = 0;
  tempoInicioPartida = Date.now();

  telaInicio.classList.add("oculto");
  telaFim.classList.add("oculto");
  telaJogo.classList.remove("oculto");

  atualizarPainelStatus();
  prepararRodada();
}

function atualizarPainelStatus() {
  textoRodada.textContent = `${rodadaAtual} / ${TOTAL_RODADAS}`;
  textoPontos.textContent = pontos;
}

// Gera uma conta matemática cuja dificuldade cresce conforme a rodada
function gerarContaMatematica(rodada) {
  let a, b, resultado, textoConta, explicacao;

  if (rodada <= 3) {
    // Rodadas 1 a 3: Soma simples
    a = sortearNumero(4, 15);
    b = sortearNumero(3, 12);
    resultado = a + b;
    textoConta = `${a} + ${b} = ?`;
    explicacao = `${a} + ${b} é igual a ${resultado}.`;
  } else if (rodada <= 6) {
    // Rodadas 4 a 6: Subtração
    a = sortearNumero(15, 35);
    b = sortearNumero(4, 14);
    resultado = a - b;
    textoConta = `${a} - ${b} = ?`;
    explicacao = `${a} - ${b} é igual a ${resultado}.`;
  } else if (rodada <= 8) {
    // Rodadas 7 e 8: Multiplicação (tabuada)
    a = sortearNumero(3, 9);
    b = sortearNumero(3, 8);
    resultado = a * b;
    textoConta = `${a} × ${b} = ?`;
    explicacao = `${a} × ${b} é igual a ${resultado}.`;
  } else {
    // Rodadas 9 e 10: Expressão curta (multiplicação + soma)
    a = sortearNumero(2, 6);
    b = sortearNumero(3, 7);
    const c = sortearNumero(2, 9);
    resultado = a * b + c;
    textoConta = `(${a} × ${b}) + ${c} = ?`;
    explicacao = `Primeiro ${a} × ${b} = ${a * b}, e somando ${c} dá ${resultado}.`;
  }

  return { resultado, textoConta, explicacao };
}

// Monta um desafio novo: escolhe um formato, cria o buraco no tabuleiro 4x4 e gera 3 opções
function gerarDesafio(rodada) {
  const conta = gerarContaMatematica(rodada);

  // Nas primeiras rodadas usa formatos mais simples; depois libera todos
  const limiteFormatos = rodada <= 4 ? 4 : FORMATOS_PECAS.length;
  const indiceFormatoCorreto = sortearNumero(0, limiteFormatos - 1);
  const formatoCorreto = FORMATOS_PECAS[indiceFormatoCorreto];

  // Escolhe uma posição no tabuleiro 4x4 onde a peça caiba inteira
  const maxLinha = Math.max(...formatoCorreto.celulas.map((c) => c[0]));
  const maxColuna = Math.max(...formatoCorreto.celulas.map((c) => c[1]));
  const offsetLinha = sortearNumero(0, 3 - maxLinha);
  const offsetColuna = sortearNumero(0, 3 - maxColuna);

  // Marca as coordenadas exatas do buraco no tabuleiro 4x4
  const celulasBuraco = formatoCorreto.celulas.map(([l, c]) => [
    l + offsetLinha,
    c + offsetColuna
  ]);

  // Cria as 3 peças de escolha:
  // 1) A peça certa (formato certo + resultado certo)
  const pecaCerta = {
    correta: true,
    formato: formatoCorreto,
    valor: conta.resultado,
    motivoErro: ""
  };

  // 2) Uma peça com o formato certo, mas resultado matemático errado
  const desvio = sortearNumero(1, 4) * (Math.random() < 0.5 ? 1 : -1);
  const valorErrado = Math.max(1, conta.resultado + desvio);
  const pecaValorErrado = {
    correta: false,
    formato: formatoCorreto,
    valor: valorErrado,
    motivoErro: `O formato até encaixava, mas o resultado da conta era ${conta.resultado}, e não ${valorErrado}.`
  };

  // 3) Uma peça com o resultado certo, mas formato geométrico diferente
  let indiceOutroFormato = (indiceFormatoCorreto + sortearNumero(1, limiteFormatos - 1)) % limiteFormatos;
  if (indiceOutroFormato === indiceFormatoCorreto) {
    indiceOutroFormato = (indiceFormatoCorreto + 1) % FORMATOS_PECAS.length;
  }
  const outroFormato = FORMATOS_PECAS[indiceOutroFormato];
  const pecaFormatoErrado = {
    correta: false,
    formato: outroFormato,
    valor: conta.resultado,
    motivoErro: `O número ${conta.resultado} estava certo, mas o formato (${outroFormato.nome}) não encaixa no buraco (${formatoCorreto.nome}).`
  };

  // Embaralha as 3 peças
  const opcoes = embaralharArray([pecaCerta, pecaValorErrado, pecaFormatoErrado]);

  // Tempo de memorização diminui aos poucos (de 4,5s na rodada 1 até 2,5s na rodada 10)
  const tempoMemorizacaoMs = Math.max(2500, 4700 - rodada * 220);

  return {
    conta,
    formatoCorreto,
    celulasBuraco,
    opcoes,
    tempoMemorizacaoMs,
    acertouUltima: false
  };
}

function prepararRodada() {
  limparTemporizadores();
  atualizarPainelStatus();

  desafioAtual = gerarDesafio(rodadaAtual);
  faseAtual = "memorizando";

  // Configurar textos e visual da fase de memorização
  textoFase.textContent = "Memorize!";
  textoInstrucao.textContent = "Memorize o encaixe amarelo e a conta:";
  visorConta.textContent = desafioAtual.conta.textoConta;
  visorConta.classList.remove("apagado");

  caixaFeedback.classList.add("oculto");
  caixaFeedback.classList.remove("acerto", "erro");

  tabuleiroEl.classList.remove("no-escuro", "revelado");
  desenharTabuleiro(desafioAtual.celulasBuraco, false);

  rotuloPecas.textContent = "Aguarde a luz apagar para escolher...";
  desenharPecas(desafioAtual.opcoes, true);

  avisarPortalTamanho();

  // Animar a barra de tempo e apagar a luz ao terminar
  const inicio = Date.now();
  const duracao = desafioAtual.tempoMemorizacaoMs;
  barraTempo.style.width = "100%";

  intervaloBarra = setInterval(() => {
    const passado = Date.now() - inicio;
    const restante = Math.max(0, 100 - (passado / duracao) * 100);
    barraTempo.style.width = `${restante}%`;
  }, 50);

  cronometroMemorizacao = setTimeout(() => {
    apagarLuz();
  }, duracao);
}

function apagarLuz() {
  limparTemporizadores();
  faseAtual = "escuro";

  textoFase.textContent = "No Escuro!";
  textoInstrucao.textContent = "Qual peça encaixa no buraco e resolve a conta?";
  visorConta.textContent = "? ? ?";
  visorConta.classList.add("apagado");
  barraTempo.style.width = "0%";

  // Escurece o tabuleiro para esconder o buraco
  tabuleiroEl.classList.add("no-escuro");

  // Libera os botões das peças
  rotuloPecas.textContent = "Escolha a peça correta:";
  desenharPecas(desafioAtual.opcoes, false);

  avisarPortalTamanho();
}

function verificarEscolha(pecaEscolhida) {
  if (faseAtual !== "escuro") return;
  faseAtual = "feedback";

  // Acende a luz de volta para mostrar o resultado
  tabuleiroEl.classList.remove("no-escuro");
  tabuleiroEl.classList.add("revelado");
  visorConta.textContent = desafioAtual.conta.textoConta;
  visorConta.classList.remove("apagado");

  // Bloqueia os botões de peças
  desenharPecas(desafioAtual.opcoes, true);

  if (pecaEscolhida.correta) {
    desafioAtual.acertouUltima = true;
    pontos += PONTOS_POR_ACERTO;
    atualizarPainelStatus();
    textoFase.textContent = "Acertou!";

    desenharTabuleiro(desafioAtual.celulasBuraco, true);
    caixaFeedback.classList.add("acerto");
    textoFeedback.textContent = `Muito bem! ${desafioAtual.conta.explicacao} E o formato (${desafioAtual.formatoCorreto.nome}) encaixou certinho!`;
    btnContinuar.textContent = rodadaAtual < TOTAL_RODADAS ? "Próxima Rodada" : "Ver Resultado Final";
  } else {
    desafioAtual.acertouUltima = false;
    textoFase.textContent = "Ops!";

    desenharTabuleiro(desafioAtual.celulasBuraco, false);
    caixaFeedback.classList.add("erro");
    textoFeedback.textContent = `Não foi dessa vez! ${pecaEscolhida.motivoErro} A rodada vai recomeçar com peças e números diferentes.`;
    btnContinuar.textContent = "Tentar Novo Desafio";
  }

  caixaFeedback.classList.remove("oculto");
  avisarPortalTamanho();
}

function finalizarJogo() {
  faseAtual = "fim";
  const tempoTotalMs = Date.now() - tempoInicioPartida;

  telaJogo.classList.add("oculto");
  telaFim.classList.remove("oculto");

  document.getElementById("pontos-finais").textContent = pontos;
  document.getElementById("tempo-final").textContent = formatarTempo(tempoTotalMs);

  avisarPortalFim(tempoTotalMs);
  avisarPortalTamanho();
}

// --- FUNÇÕES DE DESENHO NA TELA ---

function desenharTabuleiro(celulasBuraco, encaixado) {
  tabuleiroEl.innerHTML = "";

  for (let linha = 0; linha < 4; linha++) {
    for (let coluna = 0; coluna < 4; coluna++) {
      const celula = document.createElement("div");
      celula.classList.add("celula");

      const ehBuraco = celulasBuraco.some(([l, c]) => l === linha && c === coluna);
      if (ehBuraco) {
        celula.classList.add(encaixado ? "encaixada" : "buraco");
      } else {
        celula.classList.add("preenchida");
      }

      tabuleiroEl.appendChild(celula);
    }
  }
}

function desenharPecas(opcoes, desabilitado) {
  listaPecasEl.innerHTML = "";

  opcoes.forEach((peca, indice) => {
    const botao = document.createElement("button");
    botao.type = "button";
    botao.classList.add("btn-peca");
    botao.disabled = desabilitado;
    botao.setAttribute("aria-label", `Opção ${indice + 1}: formato ${peca.formato.nome} com valor ${peca.valor}`);

    // Mini grade 3x3 para desenhar o formato da peça
    const miniGrade = document.createElement("div");
    miniGrade.classList.add("mini-grade");
    miniGrade.setAttribute("aria-hidden", "true");

    for (let l = 0; l < 3; l++) {
      for (let c = 0; c < 3; c++) {
        const bloco = document.createElement("div");
        bloco.classList.add("mini-bloco");
        const ativo = peca.formato.celulas.some(([pl, pc]) => pl === l && pc === c);
        if (ativo) {
          bloco.classList.add("ativo");
        }
        miniGrade.appendChild(bloco);
      }
    }

    const etiquetaValor = document.createElement("span");
    etiquetaValor.classList.add("valor-peca");
    etiquetaValor.textContent = peca.valor;

    botao.appendChild(miniGrade);
    botao.appendChild(etiquetaValor);

    botao.addEventListener("click", () => verificarEscolha(peca));
    listaPecasEl.appendChild(botao);
  });
}

// --- UTILITÁRIOS ---

function sortearNumero(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function embaralharArray(lista) {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

function formatarTempo(ms) {
  const totalSegundos = Math.floor(ms / 1000);
  const minutos = String(Math.floor(totalSegundos / 60)).padStart(2, "0");
  const segundos = String(totalSegundos % 60).padStart(2, "0");
  return `${minutos}:${segundos}`;
}

function limparTemporizadores() {
  if (cronometroMemorizacao) {
    clearTimeout(cronometroMemorizacao);
    cronometroMemorizacao = null;
  }
  if (intervaloBarra) {
    clearInterval(intervaloBarra);
    intervaloBarra = null;
  }
}

// Inicialização ao carregar a página
desenharTabuleiro([[1, 1], [1, 2]], false);
avisarPortalPronto();
avisarPortalTamanho();