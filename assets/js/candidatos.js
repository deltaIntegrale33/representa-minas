"use strict";

const cargos = {
  governo: {
    titulo: "Governo de Minas",
    descricao:
      "Candidaturas a governador e vice-governador de Minas Gerais nas eleições de 2026.",
    arquivo: "dados/governo-2026.json",
  },
  senado: {
    titulo: "Senado",
    descricao:
      "Candidaturas ao Senado por Minas Gerais nas eleições de 2026.",
    arquivo: "dados/senado-2026.json",
  },
  "deputado-federal": {
    titulo: "Câmara dos Deputados",
    descricao:
      "Candidaturas a deputado federal por Minas Gerais nas eleições de 2026.",
    arquivo: "dados/deputado-federal-2026.json",
  },
  "deputado-estadual": {
    titulo: "Assembleia de Minas",
    descricao:
      "Candidaturas a deputado estadual por Minas Gerais nas eleições de 2026.",
    arquivo: "dados/deputado-estadual-2026.json",
  },
};

const elementos = {
  titulo: document.getElementById("titulo-cargo"),
  descricao: document.getElementById("descricao-cargo"),
  filtros: document.getElementById("secao-filtros"),
  avisoFiltros: document.getElementById("aviso-filtros"),
  nome: document.getElementById("filtro-nome"),
  partido: document.getElementById("filtro-partido"),
  resultado: document.getElementById("filtro-resultado"),
  resumo: document.getElementById("resumo-resultados"),
  lista: document.getElementById("lista-candidatos"),
  estado: document.getElementById("estado-listagem"),
  tituloEstado: document.getElementById("titulo-estado"),
  descricaoEstado: document.getElementById("descricao-estado"),
};

let candidaturas = [];
let candidaturasFiltradas = [];
let paginaAtual = 1;

const ITENS_POR_PAGINA = 20;

const paginacao = {
  painel: document.getElementById("paginacao"),
  anterior: document.getElementById("pagina-anterior"),
  proxima: document.getElementById("pagina-proxima"),
  indicador: document.getElementById("indicador-pagina"),
};

function normalizar(texto) {
  return String(texto ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR")
    .trim();
}

function mostrarEstado(titulo, descricao) {
  elementos.estado.hidden = false;
  elementos.tituloEstado.textContent = titulo;
  elementos.descricaoEstado.textContent = descricao;
}

function habilitarFiltros(habilitar) {
  elementos.filtros
    .querySelectorAll("fieldset, input, select, button")
    .forEach((campo) => {
      campo.disabled = !habilitar;
    });
}

function criarParagrafo(texto) {
  const paragrafo = document.createElement("p");
  paragrafo.textContent = texto;
  return paragrafo;
}

function criarCartao(candidatura) {
  const cartao = document.createElement("article");
  cartao.className = "cartao-candidatura";

  const titulo = document.createElement("h3");
  titulo.textContent =
    candidatura.nomeUrna || candidatura.nome || "Nome não informado";

  const partido = candidatura.partido || "Partido não informado";
  const numero = candidatura.numero || "Não informado";

  const resultado = document.createElement("span");
  resultado.className = "resultado-candidatura";
  resultado.textContent =
  candidatura.resultado === "ELEITO POR QP"
    ? "ELEITO POR QUOCIENTE PARTIDARIO"
    : candidatura.resultado || "Sem resultado informado";

  if (candidatura.grupoResultado === "eleitos") {
    resultado.classList.add("resultado-eleito");
  }

  cartao.append(
    titulo,
    criarParagrafo(`${partido} · Número: ${numero}`),
    resultado,
  );

  if (candidatura.cargo === "governo") {
    const descricaoCargo = document.createElement("p");

    const nomesCargos = {
      GOVERNADOR: "Governador",
      "VICE-GOVERNADOR": "Vice-governador",
    };

    descricaoCargo.textContent =
      nomesCargos[candidatura.cargoDescricao] ||
      candidatura.cargoDescricao ||
      "Cargo não informado";

    const tituloCartao = cartao.querySelector("h3");

  if (tituloCartao) {
      tituloCartao.insertAdjacentElement("afterend", descricaoCargo);
    } else {
      cartao.prepend(descricaoCargo);
    }
  }
  const linkDetalhes = document.createElement("a");

  const parametrosDetalhes = new URLSearchParams({
    cargo: candidatura.cargo,
    id: candidatura.id,
  });

  linkDetalhes.href =
    `candidato.html?${parametrosDetalhes.toString()}`;

  linkDetalhes.className = "botao botao-secundario";
  linkDetalhes.textContent = "Ver detalhes";

  linkDetalhes.setAttribute(
    "aria-label",
    `Ver detalhes de ${
      candidatura.nomeUrna ||
      candidatura.nome ||
      "candidatura sem nome informado"
    }`
  );

  const areaDetalhes = document.createElement("div");
  areaDetalhes.append(linkDetalhes);
  cartao.append(areaDetalhes);
  
  return cartao;
}

function preencherPartidos() {
  elementos.partido.replaceChildren(new Option("Todos os partidos", ""));

  const partidos = [
    ...new Set(
      candidaturas
        .map((candidatura) => candidatura.partido)
        .filter(Boolean),
    ),
  ].sort((a, b) => a.localeCompare(b, "pt-BR"));

  for (const partido of partidos) {
    elementos.partido.add(new Option(partido, partido));
  }
}

function aplicarFiltros() {
  const nome = normalizar(elementos.nome.value);
  const partido = elementos.partido.value;
  const resultado = elementos.resultado.value;

  candidaturasFiltradas = candidaturas.filter((candidatura) => {
    const correspondeNome =
      normalizar(candidatura.nomeUrna).includes(nome) ||
      normalizar(candidatura.nome).includes(nome);

    const correspondePartido =
      !partido || candidatura.partido === partido;

    const correspondeResultado =
      resultado === "todos" ||
      candidatura.grupoResultado === resultado;

    return correspondeNome && correspondePartido && correspondeResultado;
  });

  candidaturasFiltradas.sort((a, b) => {
    const prioridadeA = a.grupoResultado === "eleitos" ? 0 : 1;
    const prioridadeB = b.grupoResultado === "eleitos" ? 0 : 1;

    return (
      prioridadeA - prioridadeB ||
      (a.nomeUrna || a.nome || "").localeCompare(
        b.nomeUrna || b.nome || "",
        "pt-BR",
      )
    );
  });

  paginaAtual = 1;
  renderizarPagina();
}

function renderizarPagina() {
  const total = candidaturasFiltradas.length;

  if (total === 0) {
    elementos.lista.replaceChildren();
    elementos.resumo.textContent =
      `Nenhuma candidatura encontrada entre ${candidaturas.length} registros.`;

    paginacao.painel.hidden = true;
    paginacao.indicador.textContent = "";
    paginacao.anterior.disabled = true;
    paginacao.proxima.disabled = true;

    mostrarEstado(
      "Nenhuma candidatura encontrada",
      "Altere os filtros ou use “Limpar filtros” para refazer a consulta.",
    );
    return;
  }

  const totalPaginas = Math.ceil(total / ITENS_POR_PAGINA);
  paginaAtual = Math.max(1, Math.min(paginaAtual, totalPaginas));

  const inicio = (paginaAtual - 1) * ITENS_POR_PAGINA;
  const fim = Math.min(inicio + ITENS_POR_PAGINA, total);

  const fragmento = document.createDocumentFragment();

  for (const candidatura of candidaturasFiltradas.slice(inicio, fim)) {
    fragmento.append(criarCartao(candidatura));
  }

  elementos.lista.replaceChildren(fragmento);
  elementos.estado.hidden = true;

  elementos.resumo.textContent =
    `Exibindo ${inicio + 1}–${fim} de ${total} candidaturas encontradas. ` +
    `Total da base: ${candidaturas.length}.`;

  paginacao.painel.hidden = totalPaginas <= 1;
  paginacao.indicador.textContent =
    `Página ${paginaAtual} de ${totalPaginas}`;

  paginacao.anterior.disabled = paginaAtual === 1;
  paginacao.proxima.disabled = paginaAtual === totalPaginas;
}

function mudarPagina(deslocamento) {
  const totalPaginas = Math.ceil(
    candidaturasFiltradas.length / ITENS_POR_PAGINA,
  );
  const destino = paginaAtual + deslocamento;

  if (destino < 1 || destino > totalPaginas) {
    return;
  }

  paginaAtual = destino;
  renderizarPagina();

  elementos.resumo.setAttribute("tabindex", "-1");
  elementos.resumo.focus({ preventScroll: true });
  elementos.resumo.scrollIntoView({
    behavior: "instant",
    block: "start",
  });
}

function configurarPaginacao() {
  paginacao.anterior.addEventListener("click", () => {
    mudarPagina(-1);
  });

  paginacao.proxima.addEventListener("click", () => {
    mudarPagina(1);
  });
}

function configurarFiltros() {
  elementos.nome.addEventListener("input", aplicarFiltros);
  elementos.partido.addEventListener("change", aplicarFiltros);
  elementos.resultado.addEventListener("change", aplicarFiltros);

  const botaoLimpar = elementos.filtros.querySelector(
    'button[type="reset"]',
  );

  if (botaoLimpar) {
    botaoLimpar.addEventListener("click", (evento) => {
      evento.preventDefault();
      elementos.nome.value = "";
      elementos.partido.value = "";
      elementos.resultado.value = "eleitos";
      aplicarFiltros();
    });
  }

  const formulario = elementos.nome.closest("form");

  if (formulario) {
    formulario.addEventListener("submit", (evento) => {
      evento.preventDefault();
      aplicarFiltros();
    });
  }
}

async function iniciar() {
  const parametro = new URLSearchParams(window.location.search).get("cargo");

  elementos.lista.replaceChildren();
  habilitarFiltros(false);

  if (!Object.prototype.hasOwnProperty.call(cargos, parametro)) {
    elementos.filtros.hidden = true;
    elementos.titulo.textContent = "Candidaturas";
    elementos.descricao.textContent =
      "Escolha um cargo na página inicial para consultar as candidaturas.";
    elementos.resumo.textContent = "Nenhuma base carregada.";

    mostrarEstado(
      "Selecione um cargo",
      "Volte à página inicial e escolha um dos quatro grupos.",
    );
    return;
  }

  const cargo = cargos[parametro];

  document.title = `${cargo.titulo} — Representa Minas`;
  elementos.titulo.textContent = cargo.titulo;
  elementos.descricao.textContent = cargo.descricao;
  elementos.filtros.hidden = false;

  if (!cargo.arquivo) {
    elementos.avisoFiltros.textContent =
      "Os filtros estarão disponíveis quando os dados forem carregados.";
    elementos.resumo.textContent = "Nenhuma base carregada.";

    mostrarEstado(
      "Dados ainda não disponíveis",
      "A base deste cargo ainda não foi adicionada ao site.",
    );
    return;
  }

  elementos.avisoFiltros.textContent = "Carregando filtros.";
  elementos.resumo.textContent = "Carregando candidaturas.";
  mostrarEstado("Carregando dados", "Aguarde a leitura da base.");

  try {
    const resposta = await fetch(cargo.arquivo);

    if (!resposta.ok) {
      throw new Error(`Falha ao carregar a base: HTTP ${resposta.status}`);
    }

    const dados = await resposta.json();

    if (
      dados.ano !== 2026 ||
      dados.uf !== "MG" ||
      dados.cargo !== parametro ||
      !Array.isArray(dados.candidaturas)
    ) {
      throw new Error("O arquivo não corresponde à base esperada.");
    }

    candidaturas = dados.candidaturas;

    preencherPartidos();
    configurarFiltros();
    configurarPaginacao();

    elementos.nome.value = "";
    elementos.partido.value = "";
    elementos.resultado.value = "eleitos";

    elementos.avisoFiltros.textContent =
      "Combine os filtros. Registros sem resultado informado aparecem " +
      "em “Outras situações” ou “Todos”.";

    habilitarFiltros(true);
    aplicarFiltros();
  } catch (erro) {
    console.error(erro);
    habilitarFiltros(false);
    elementos.avisoFiltros.textContent = "Filtros indisponíveis.";
    elementos.resumo.textContent = "Não foi possível carregar a base.";

    mostrarEstado(
      "Não foi possível carregar os dados",
      "Abra o site pelo servidor local e confira se o arquivo " +
      "dados/senado-2026.json existe. Depois, atualize a página.",
    );
  }
}

iniciar();