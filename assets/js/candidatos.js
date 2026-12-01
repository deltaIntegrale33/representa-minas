"use strict";

const categorias = {
  governo: {
    titulo: "Governo de Minas",
    descricao:
      "Candidaturas a governador e vice-governador de Minas Gerais."
  },

  senado: {
    titulo: "Senado",
    descricao:
      "Candidaturas ao Senado por Minas Gerais nas eleições de 2026."
  },

  "deputado-federal": {
    titulo: "Câmara dos Deputados",
    descricao:
      "Candidaturas a deputado federal por Minas Gerais."
  },

  "deputado-estadual": {
    titulo: "Assembleia de Minas",
    descricao:
      "Candidaturas a deputado estadual por Minas Gerais."
  }
};

const parametros = new URLSearchParams(window.location.search);
const cargo = parametros.get("cargo");

const categoriaValida =
  cargo !== null &&
  Object.prototype.hasOwnProperty.call(categorias, cargo);

if (categoriaValida) {
  const categoria = categorias[cargo];

  document.title = `${categoria.titulo} — Representa Minas`;

  document.getElementById("titulo-cargo").textContent =
    categoria.titulo;

  document.getElementById("descricao-cargo").textContent =
    categoria.descricao;

  document.getElementById("secao-filtros").hidden = false;

  document.getElementById("titulo-estado").textContent =
    "Dados ainda não disponíveis";

  document.getElementById("descricao-estado").textContent =
    "A ausência de registros nesta tela não significa que não existam candidaturas.";
} else if (cargo !== null) {
  document.getElementById("titulo-cargo").textContent =
    "Categoria não encontrada";

  document.getElementById("descricao-cargo").textContent =
    "O cargo informado no endereço não corresponde a uma categoria do portal.";

  document.getElementById("titulo-estado").textContent =
    "Escolha uma categoria válida";
}