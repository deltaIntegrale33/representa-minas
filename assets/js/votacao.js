"use strict";

(() => {
  const secao = document.getElementById("secao-votacao");
  const status = document.getElementById("status-votacao");
  const conteudo = document.getElementById("conteudo-votacao");

  const parametros = new URLSearchParams(window.location.search);
  const identificador = parametros.get("id");
  const cargo = parametros.get("cargo");

  const cargosPermitidos = new Set([
    "governo",
    "senado",
    "deputado-federal",
    "deputado-estadual",
  ]);

  const formatoNumero = new Intl.NumberFormat("pt-BR");

  const formatoPercentual = new Intl.NumberFormat("pt-BR", {
    style: "percent",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  function criarElemento(tag, texto, classe) {
    const elemento = document.createElement(tag);

    if (texto !== undefined) {
      elemento.textContent = texto;
    }

    if (classe) {
      elemento.className = classe;
    }

    return elemento;
  }

  async function carregarJson(caminho) {
    const resposta = await fetch(caminho);

    if (!resposta.ok) {
      throw new Error(
        `Falha ao carregar ${caminho}: HTTP ${resposta.status}`
      );
    }

    return resposta.json();
  }

  function quantidadeValida(valor) {
    return Number.isSafeInteger(valor) && valor >= 0;
  }

  function validarTurno(turno) {
    if (
      ![1, 2].includes(turno.turno) ||
      !quantidadeValida(turno.votosNominais) ||
      !quantidadeValida(turno.votosValidos) ||
      turno.votosValidos > turno.votosNominais ||
      !Array.isArray(turno.municipios) ||
      !Array.isArray(turno.destinacoes)
    ) {
      throw new Error("Dados de votação inválidos.");
    }

    const codigos = new Set();
    let somaNominais = 0;
    let somaValidos = 0;

    for (const municipio of turno.municipios) {
      if (
        typeof municipio.codigoTse !== "string" ||
        typeof municipio.nome !== "string" ||
        codigos.has(municipio.codigoTse) ||
        !quantidadeValida(municipio.votosNominais) ||
        !quantidadeValida(municipio.votosValidos) ||
        municipio.votosValidos > municipio.votosNominais
      ) {
        throw new Error("Dados municipais inválidos.");
      }

      codigos.add(municipio.codigoTse);
      somaNominais += municipio.votosNominais;
      somaValidos += municipio.votosValidos;
    }

    if (
      somaNominais !== turno.votosNominais ||
      somaValidos !== turno.votosValidos
    ) {
      throw new Error("Os totais municipais não conferem.");
    }

    let nominaisPorDestinacao = 0;
    let validosPorDestinacao = 0;

    for (const destinacao of turno.destinacoes) {
      if (
        typeof destinacao.descricao !== "string" ||
        !quantidadeValida(destinacao.votosNominais) ||
        !quantidadeValida(destinacao.votosValidos) ||
        destinacao.votosValidos > destinacao.votosNominais
      ) {
        throw new Error("Destinação de votos inválida.");
      }

      nominaisPorDestinacao += destinacao.votosNominais;
      validosPorDestinacao += destinacao.votosValidos;
    }

    if (
      nominaisPorDestinacao !== turno.votosNominais ||
      validosPorDestinacao !== turno.votosValidos
    ) {
      throw new Error("Os totais por destinação não conferem.");
    }
  }

  function criarTabela(municipios, totalNominais, legenda) {
    const envoltorio = criarElemento(
      "div",
      undefined,
      "tabela-votacao-container"
    );

    envoltorio.tabIndex = 0;
    envoltorio.setAttribute("role", "region");
    envoltorio.setAttribute("aria-label", legenda);

    const tabela = criarElemento(
      "table",
      undefined,
      "tabela-votacao"
    );

    tabela.append(criarElemento("caption", legenda));

    const cabecalho = document.createElement("thead");
    const linhaCabecalho = document.createElement("tr");

    for (const texto of [
      "Município",
      "Votos nominais",
      "Votos válidos",
      "% dos votos nominais da candidatura",
    ]) {
      const celula = criarElemento("th", texto);
      celula.scope = "col";
      linhaCabecalho.append(celula);
    }

    cabecalho.append(linhaCabecalho);

    const corpo = document.createElement("tbody");

    for (const municipio of municipios) {
      const linha = document.createElement("tr");
      const nome = criarElemento("th", municipio.nome);
      nome.scope = "row";

      const percentual =
        totalNominais > 0
          ? formatoPercentual.format(
              municipio.votosNominais / totalNominais
            )
          : "Não se aplica";

      linha.append(
        nome,
        criarElemento(
          "td",
          formatoNumero.format(municipio.votosNominais)
        ),
        criarElemento(
          "td",
          formatoNumero.format(municipio.votosValidos)
        ),
        criarElemento("td", percentual)
      );

      corpo.append(linha);
    }

    tabela.append(cabecalho, corpo);
    envoltorio.append(tabela);

    return envoltorio;
  }

  function criarPainelTurno(turno) {
    const painel = criarElemento(
      "section",
      undefined,
      "cartao-candidatura painel-votacao"
    );

    const titulo = criarElemento(
      "h3",
      `${turno.turno}º turno`
    );

    titulo.id = `titulo-votacao-turno-${turno.turno}`;
    painel.setAttribute("aria-labelledby", titulo.id);

    const resumo = criarElemento(
      "dl",
      undefined,
      "dados-candidatura"
    );

    const totais = [
      ["Votos nominais registrados", turno.votosNominais],
      ["Votos nominais válidos", turno.votosValidos],
    ];

    for (const [rotulo, valor] of totais) {
      const item = document.createElement("div");

      item.append(
        criarElemento("dt", rotulo),
        criarElemento("dd", formatoNumero.format(valor))
      );

      resumo.append(item);
    }

    const tituloDestinacoes = criarElemento(
      "h4",
      "Destinação dos votos"
    );

    const destinacoes = document.createElement("ul");

    for (const destinacao of turno.destinacoes) {
      destinacoes.append(
        criarElemento(
          "li",
          `${destinacao.descricao}: ` +
          `${formatoNumero.format(destinacao.votosNominais)} votos nominais; ` +
          `${formatoNumero.format(destinacao.votosValidos)} válidos.`
        )
      );
    }

    painel.append(titulo, resumo, tituloDestinacoes, destinacoes);

    const municipios = [...turno.municipios].sort((a, b) => {
      return (
        b.votosNominais - a.votosNominais ||
        a.nome.localeCompare(b.nome, "pt-BR")
      );
    });

    const comVotos = municipios.filter(
      (municipio) => municipio.votosNominais > 0
    );

    painel.append(
      criarElemento(
        "p",
        "O percentual indica a parcela dos votos nominais da candidatura " +
        "que veio de cada município. Não representa a porcentagem dos " +
        "eleitores do município.",
        "texto-auxiliar"
      )
    );

    if (comVotos.length > 0) {
      painel.append(
        criarTabela(
          comVotos.slice(0, 10),
          turno.votosNominais,
          "Até 10 municípios com mais votos nominais"
        )
      );
    } else {
      painel.append(
        criarElemento(
          "p",
          "Os registros deste turno somam zero votos nominais."
        )
      );
    }

    const expansivel = document.createElement("details");

    const sumario = criarElemento(
      "summary",
      `Consultar todos os municípios presentes na base (${municipios.length})`
    );

    expansivel.append(sumario);

    let tabelaCompletaCriada = false;

    expansivel.addEventListener("toggle", () => {
      if (!expansivel.open || tabelaCompletaCriada) {
        return;
      }

      expansivel.append(
        criarTabela(
          municipios,
          turno.votosNominais,
          "Todos os municípios presentes nos registros desta candidatura"
        )
      );

      tabelaCompletaCriada = true;
    });

    painel.append(expansivel);

    return painel;
  }

  async function iniciarVotacao() {
    if (
      !secao ||
      !status ||
      !conteudo ||
      !identificador ||
      !/^\d+$/.test(identificador) ||
      !cargosPermitidos.has(cargo)
    ) {
      return;
    }

    secao.hidden = false;
    status.textContent = "Carregando votação.";

    try {
      const indice = await carregarJson(
        "dados/votacao/2026/indice.json"
      );

      if (
        indice.ano !== 2026 ||
        indice.uf !== "MG" ||
        !indice.candidaturas ||
        typeof indice.candidaturas !== "object"
      ) {
        throw new Error("Índice de votação inválido.");
      }

      const registro = indice.candidaturas[identificador];

      if (!registro || registro.cargo !== cargo) {
        status.textContent =
          "Esta candidatura não foi localizada no índice de votação.";
        return;
      }

      if (registro.status === "sem-registros") {
        status.textContent =
          "Os dados de votação desta candidatura não estão disponíveis.";
        return;
      }

      const caminhoEsperado =
        `dados/votacao/2026/${identificador}.json`;

      if (
        registro.status !== "disponivel" ||
        registro.arquivo !== caminhoEsperado
      ) {
        throw new Error("Referência de votação inválida.");
      }

      const dados = await carregarJson(caminhoEsperado);

      if (
        dados.id !== identificador ||
        dados.ano !== 2026 ||
        dados.uf !== "MG" ||
        dados.cargo !== cargo ||
        !Array.isArray(dados.turnos) ||
        dados.turnos.length === 0
      ) {
        throw new Error("Arquivo de votação incompatível.");
      }

      const turnosEncontrados = new Set();

      for (const turno of dados.turnos) {
        validarTurno(turno);

        if (turnosEncontrados.has(turno.turno)) {
          throw new Error("Turno repetido no arquivo.");
        }

        turnosEncontrados.add(turno.turno);
      }

      const fragmento = document.createDocumentFragment();

      for (const turno of [...dados.turnos].sort(
        (a, b) => a.turno - b.turno
      )) {
        fragmento.append(criarPainelTurno(turno));
      }

      conteudo.replaceChildren(fragmento);
      status.textContent = "";
    } catch (erro) {
      console.error("Erro ao carregar votação:", erro);

      conteudo.replaceChildren();
      status.textContent =
        "Não foi possível exibir a votação. Tente novamente mais tarde.";
    }
  }

  iniciarVotacao();
})();