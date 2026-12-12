"use strict";

(() => {
  const bases = {
    governo: "dados/governo-2026.json",
    senado: "dados/senado-2026.json",
    "deputado-federal": "dados/deputado-federal-2026.json",
    "deputado-estadual": "dados/deputado-estadual-2026.json",
  };

  const campo = document.getElementById("busca-nome");
  const formulario = campo.closest("form");
  const botao = formulario.querySelector('button[type="submit"]');
  const aviso = document.getElementById("aviso-busca");

  const ITENS_POR_PAGINA = 20;

  let baseCompleta = null;
  let resultados = [];
  let paginaAtual = 1;
  let termoAtual = "";

  const painel = document.createElement("section");
  painel.id = "resultados-busca";
  painel.className = "secao-resultados";
  painel.setAttribute("aria-labelledby", "titulo-resultados-busca");
  painel.hidden = true;

  const titulo = document.createElement("h3");
  titulo.id = "titulo-resultados-busca";
  titulo.textContent = "Resultados da busca";

  const resumo = document.createElement("p");
  resumo.className = "texto-auxiliar";
  resumo.setAttribute("role", "status");
  resumo.setAttribute("tabindex", "-1");

  const lista = document.createElement("div");
  lista.className = "grade-cargos";

  const navegacao = document.createElement("nav");
  navegacao.className = "paginacao";
  navegacao.setAttribute("aria-label", "Páginas dos resultados da busca");
  navegacao.hidden = true;

  const anterior = document.createElement("button");
  anterior.type = "button";
  anterior.className = "botao botao-secundario";
  anterior.textContent = "Anterior";

  const indicador = document.createElement("span");
  indicador.setAttribute("aria-live", "polite");

  const proxima = document.createElement("button");
  proxima.type = "button";
  proxima.className = "botao botao-secundario";
  proxima.textContent = "Próxima";

  navegacao.append(anterior, indicador, proxima);
  painel.append(titulo, resumo, lista, navegacao);
  formulario.after(painel);

  campo.disabled = false;
  campo.required = true;
  botao.disabled = false;

  aviso.textContent =
    "Pesquise pelo nome completo ou nome na urna, em todos os cargos e resultados.";

  async function carregarBases() {
    if (baseCompleta !== null) {
      return baseCompleta;
    }

    const carregadas = await Promise.all(
      Object.entries(bases).map(async ([cargo, arquivo]) => {
        const resposta = await fetch(arquivo);

        if (!resposta.ok) {
          throw new Error(
            `Falha ao carregar ${arquivo}: HTTP ${resposta.status}`
          );
        }

        const dados = await resposta.json();

        if (
          dados.ano !== 2026 ||
          dados.uf !== "MG" ||
          dados.cargo !== cargo ||
          !Array.isArray(dados.candidaturas)
        ) {
          throw new Error(`Base inesperada: ${arquivo}`);
        }

        return dados.candidaturas;
      })
    );

    baseCompleta = carregadas.flat();
    return baseCompleta;
  }

  function atualizarEndereco() {
    const url = new URL(window.location.href);

    url.searchParams.set("busca", termoAtual);
    url.searchParams.set("paginaBusca", String(paginaAtual));

    if (url.href !== window.location.href) {
      window.history.replaceState(null, "", url);
    }
  }

  function criarCartao(candidatura) {
    return Cartoes.criar(candidatura, {
      origem: "busca",
      busca: termoAtual,
      paginaBusca: String(paginaAtual),
    });
  }

  function renderizarResultados() {
    const total = resultados.length;
    const totalPaginas = Math.max(
      1,
      Math.ceil(total / ITENS_POR_PAGINA)
    );

    paginaAtual = Math.max(
      1,
      Math.min(paginaAtual, totalPaginas)
    );

    atualizarEndereco();

    const inicio = (paginaAtual - 1) * ITENS_POR_PAGINA;
    const fim = Math.min(inicio + ITENS_POR_PAGINA, total);
    const fragmento = document.createDocumentFragment();

    for (const candidatura of resultados.slice(inicio, fim)) {
      fragmento.append(criarCartao(candidatura));
    }

    lista.replaceChildren(fragmento);

    resumo.textContent =
      total === 0
        ? `Nenhuma candidatura encontrada para “${termoAtual}”. Tente outro nome.`
        : `Exibindo ${inicio + 1}–${fim} de ${total} candidaturas encontradas para “${termoAtual}”.`;

    navegacao.hidden = totalPaginas <= 1;
    indicador.textContent =
      `Página ${paginaAtual} de ${totalPaginas}`;

    anterior.disabled = paginaAtual === 1;
    proxima.disabled = paginaAtual === totalPaginas;
  }

  function focarResultados() {
    resumo.focus({ preventScroll: true });
    resumo.scrollIntoView({
      behavior: "instant",
      block: "start",
    });
  }

  async function pesquisar(paginaDesejada = 1, moverFoco = true) {
    const termo = campo.value.trim();

    if (!Cartoes.normalizar(termo)) {
      campo.setCustomValidity("Digite um nome para pesquisar.");
      campo.reportValidity();
      return;
    }

    campo.setCustomValidity("");

    termoAtual = termo;
    paginaAtual =
      Number.isSafeInteger(paginaDesejada) && paginaDesejada > 0
        ? paginaDesejada
        : 1;

    painel.hidden = false;
    painel.setAttribute("aria-busy", "true");
    lista.replaceChildren();
    navegacao.hidden = true;
    resumo.textContent = "Pesquisando nos quatro grupos de cargos.";

    campo.disabled = true;
    botao.disabled = true;

    try {
      const candidaturas = await carregarBases();
      const termos = Cartoes.normalizar(termoAtual).split(/\s+/);

      resultados = candidaturas.filter((candidatura) => {
        const nomeCompleto = Cartoes.normalizar(candidatura.nome);
        const nomeUrna = Cartoes.normalizar(candidatura.nomeUrna);

        return (
          termos.every((parte) => nomeCompleto.includes(parte)) ||
          termos.every((parte) => nomeUrna.includes(parte))
        );
      });

      resultados.sort((a, b) => {
        const prioridadeA = a.grupoResultado === "eleitos" ? 0 : 1;
        const prioridadeB = b.grupoResultado === "eleitos" ? 0 : 1;

        return (
          prioridadeA - prioridadeB ||
          (a.nomeUrna || a.nome || "").localeCompare(
            b.nomeUrna || b.nome || "",
            "pt-BR"
          )
        );
      });

      renderizarResultados();
    } catch (erro) {
      console.error("Erro na busca:", erro);

      resultados = [];
      resumo.textContent =
        "Não foi possível concluir a busca. Tente novamente em instantes.";
    } finally {
      campo.disabled = false;
      botao.disabled = false;
      painel.setAttribute("aria-busy", "false");

      if (moverFoco) {
        focarResultados();
      }
    }
  }

  function mudarPagina(deslocamento) {
    const totalPaginas = Math.ceil(
      resultados.length / ITENS_POR_PAGINA
    );

    const destino = paginaAtual + deslocamento;

    if (destino < 1 || destino > totalPaginas) {
      return;
    }

    paginaAtual = destino;
    renderizarResultados();
    focarResultados();
  }

  campo.addEventListener("input", () => {
    campo.setCustomValidity("");
  });

  formulario.addEventListener("submit", (evento) => {
    evento.preventDefault();
    pesquisar();
  });

  anterior.addEventListener("click", () => {
    mudarPagina(-1);
  });

  proxima.addEventListener("click", () => {
    mudarPagina(1);
  });

  const parametrosIniciais = new URLSearchParams(
    window.location.search
  );

  const buscaInicial = parametrosIniciais.get("busca");

  if (buscaInicial && Cartoes.normalizar(buscaInicial)) {
    campo.value = buscaInicial;

    pesquisar(
      Number(parametrosIniciais.get("paginaBusca")),
      false
    );
  }
})();