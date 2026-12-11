"use strict";

const basesCandidaturas = {
  governo: {
    arquivo: "dados/governo-2026.json",
    descricao: "Governo de Minas",
  },
  senado: {
    arquivo: "dados/senado-2026.json",
    descricao: "Senador",
  },
  "deputado-federal": {
    arquivo: "dados/deputado-federal-2026.json",
    descricao: "Deputado federal",
  },
  "deputado-estadual": {
    arquivo: "dados/deputado-estadual-2026.json",
    descricao: "Deputado estadual",
  },
};

const nomesCargos = {
  GOVERNADOR: "Governador",
  "VICE-GOVERNADOR": "Vice-governador",
  SENADOR: "Senador",
  "DEPUTADO FEDERAL": "Deputado federal",
  "DEPUTADO ESTADUAL": "Deputado estadual",
};

const elementosDetalhes = {
  voltar: document.getElementById("voltar-listagem"),
  titulo: document.getElementById("nome-candidatura"),
  descricao: document.getElementById("descricao-candidatura"),
  status: document.getElementById("status-candidatura"),
  painel: document.getElementById("detalhes-candidatura"),
  nome: document.getElementById("dado-nome"),
  nomeUrna: document.getElementById("dado-nome-urna"),
  cargo: document.getElementById("dado-cargo"),
  partido: document.getElementById("dado-partido"),
  numero: document.getElementById("dado-numero"),
  resultado: document.getElementById("dado-resultado"),
  ano: document.getElementById("dado-ano"),
  estado: document.getElementById("dado-estado"),
};

function textoOuAusente(valor) {
  if (valor === null || valor === undefined) {
    return "Não informado";
  }

  const texto = String(valor).trim();
  return texto || "Não informado";
}

function mostrarMensagem(titulo, mensagem) {
  elementosDetalhes.painel.hidden = true;
  elementosDetalhes.titulo.textContent = titulo;
  elementosDetalhes.descricao.textContent = mensagem;
  elementosDetalhes.status.textContent = titulo;

  document.title = `${titulo} — Representa Minas`;
}

function configurarVolta(cargo, parametros) {
  const busca = parametros.get("busca");

  if (
    parametros.get("origem") === "busca" &&
    busca &&
    busca.trim()
  ) {
    const paginaInformada = Number(
      parametros.get("paginaBusca")
    );

    const pagina =
      Number.isSafeInteger(paginaInformada) && paginaInformada > 0
        ? paginaInformada
        : 1;

    const parametrosBusca = new URLSearchParams({
      busca,
      paginaBusca: String(pagina),
    });

    elementosDetalhes.voltar.href =
      `index.html?${parametrosBusca.toString()}#resultados-busca`;

    elementosDetalhes.voltar.textContent =
      "← Voltar aos resultados da busca";

    return;
  }

  const parametrosVolta = new URLSearchParams({ cargo });

  for (const campo of ["nome", "partido", "resultado", "pagina"]) {
    const valor = parametros.get(campo);

    if (valor !== null) {
      parametrosVolta.set(campo, valor);
    }
  }

  elementosDetalhes.voltar.href =
    `candidatos.html?${parametrosVolta.toString()}`;

  elementosDetalhes.voltar.textContent =
    "← Voltar às candidaturas";
}

function preencherDetalhes(candidatura, base) {
  const nome =
    candidatura.nomeUrna ||
    candidatura.nome ||
    "Nome não informado";

  const cargo =
    nomesCargos[candidatura.cargoDescricao] ||
    candidatura.cargoDescricao ||
    base.descricao;

  elementosDetalhes.titulo.textContent = nome;

  elementosDetalhes.descricao.textContent =
    `${cargo} · Minas Gerais · Eleições ${candidatura.ano}`;

  document.title = `${nome} — Representa Minas`;

  elementosDetalhes.nome.textContent =
    textoOuAusente(candidatura.nome);

  elementosDetalhes.nomeUrna.textContent =
    textoOuAusente(candidatura.nomeUrna);

  elementosDetalhes.cargo.textContent = cargo;

  elementosDetalhes.partido.textContent =
    textoOuAusente(candidatura.partido);

  elementosDetalhes.numero.textContent =
    textoOuAusente(candidatura.numero);

  elementosDetalhes.resultado.textContent =
    candidatura.resultado === "ELEITO POR QP"
      ? "ELEITO POR QUOCIENTE PARTIDÁRIO"
      : candidatura.resultado || "Sem resultado informado";

  elementosDetalhes.resultado.classList.toggle(
    "resultado-eleito",
    candidatura.grupoResultado === "eleitos"
  );

  elementosDetalhes.ano.textContent =
    textoOuAusente(candidatura.ano);

  elementosDetalhes.estado.textContent = "Minas Gerais (MG)";

  FotosCandidaturas.adicionarAosDetalhes(
    elementosDetalhes.titulo,
    elementosDetalhes.descricao,
    candidatura
  );

  elementosDetalhes.painel.hidden = false;
  elementosDetalhes.status.textContent = "";

  RedesSociaisCandidaturas.exibir(candidatura);
}

async function iniciarDetalhes() {
  const parametros = new URLSearchParams(window.location.search);
  const cargo = parametros.get("cargo");
  const identificador = parametros.get("id");

  if (
    !Object.prototype.hasOwnProperty.call(basesCandidaturas, cargo)
  ) {
    mostrarMensagem(
      "Cargo não encontrado",
      "Volte à página inicial e selecione uma candidatura."
    );
    return;
  }

  configurarVolta(cargo, parametros);

  if (!identificador || !identificador.trim()) {
    mostrarMensagem(
      "Candidatura não informada",
      "Volte à listagem e use o link “Ver detalhes” de uma candidatura."
    );
    return;
  }

  const base = basesCandidaturas[cargo];

  try {
    const resposta = await fetch(base.arquivo);

    if (!resposta.ok) {
      throw new Error(
        `Não foi possível carregar a base: HTTP ${resposta.status}`
      );
    }

    const dados = await resposta.json();

    if (
      dados.ano !== 2026 ||
      dados.uf !== "MG" ||
      dados.cargo !== cargo ||
      !Array.isArray(dados.candidaturas)
    ) {
      throw new Error(
        "A base de candidaturas tem formato inesperado."
      );
    }

    const candidatura = dados.candidaturas.find(
      (registro) => registro.id === identificador
    );

    if (!candidatura) {
      mostrarMensagem(
        "Candidatura não encontrada",
        "O identificador informado não consta nesta base. " +
        "Volte à listagem e escolha uma candidatura."
      );
      return;
    }

    preencherDetalhes(candidatura, base);
  } catch (erro) {
    console.error("Erro ao carregar a candidatura:", erro);

    mostrarMensagem(
      "Não foi possível carregar os dados",
      "Confira se o servidor local está funcionando e se o arquivo " +
      "de dados está disponível. Depois, recarregue a página."
    );
  }
}

iniciarDetalhes();