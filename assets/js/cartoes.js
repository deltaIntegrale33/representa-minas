"use strict";

const Cartoes = (() => {
  const nomesCargos = {
    GOVERNADOR: "Governador",
    "VICE-GOVERNADOR": "Vice-governador",
    SENADOR: "Senador",
    "DEPUTADO FEDERAL": "Deputado federal",
    "DEPUTADO ESTADUAL": "Deputado estadual",
  };

  function normalizar(texto) {
    return String(texto ?? "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLocaleLowerCase("pt-BR")
      .trim();
  }

  function criarParagrafo(texto) {
    const elemento = document.createElement("p");
    elemento.textContent = texto;
    return elemento;
  }

  function criar(candidatura, consulta) {
    const parametros = new URLSearchParams(consulta);
    const busca = parametros.get("origem") === "busca";
    parametros.set("cargo", candidatura.cargo);
    parametros.set("id", candidatura.id);

    const cartao = document.createElement("article");
    cartao.className = "cartao-candidatura";

    const nome =
      candidatura.nomeUrna ||
      candidatura.nome ||
      "Nome não informado";

    const nomeElemento = document.createElement(busca ? "h4" : "h3");
    nomeElemento.textContent = nome;

    const cargo =
      nomesCargos[candidatura.cargoDescricao] ||
      candidatura.cargoDescricao ||
      "Cargo não informado";

    const partido = candidatura.partido || "Partido não informado";
    const numero = candidatura.numero || "Não informado";

    const resultado = document.createElement("span");
    resultado.className = "resultado-candidatura";

    resultado.textContent =
      candidatura.resultado === "ELEITO POR QP"
        ? "ELEITO POR QUOCIENTE PARTIDÁRIO"
        : candidatura.resultado || "Sem resultado informado";

    if (candidatura.grupoResultado === "eleitos") {
      resultado.classList.add("resultado-eleito");
    }

    const link = document.createElement("a");
    link.href = `candidato.html?${parametros.toString()}`;
    link.className = "botao botao-secundario";
    link.textContent = "Ver detalhes";
    link.setAttribute("aria-label", `Ver detalhes de ${nome}`);

    const areaLink = document.createElement("div");
    areaLink.append(link);

    cartao.append(nomeElemento);
    if (busca || candidatura.cargo === "governo") {
      cartao.append(criarParagrafo(cargo));
    }

    cartao.append(
      criarParagrafo(`${partido} · Número: ${numero}`),
      resultado,
      areaLink
    );

    FotosCandidaturas.adicionarAoCartao(cartao, candidatura);

    return cartao;
  }

  return Object.freeze({ criar, normalizar });
})();
