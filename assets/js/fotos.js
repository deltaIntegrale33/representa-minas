"use strict";

const FotosCandidaturas = (() => {
  let promessaIndice = null;
  const raizPortal = new URL("../../", document.currentScript.src);
  const pastaFotos = "assets/img/candidatos/2026/";

  function carregarIndice() {
    if (promessaIndice === null) {
      promessaIndice = fetch(new URL("dados/fotos-2026.json", raizPortal))
        .then(async (resposta) => {
          if (!resposta.ok) {
            throw new Error(
              `Falha ao carregar fotos: HTTP ${resposta.status}`
            );
          }

          const dados = await resposta.json();

          if (
            dados.ano !== 2026 ||
            dados.uf !== "MG" ||
            !dados.fotos ||
            typeof dados.fotos !== "object" ||
            Array.isArray(dados.fotos)
          ) {
            throw new Error("Índice de fotos inválido.");
          }

          return dados.fotos;
        })
        .catch((erro) => {
          console.error("Erro ao consultar fotos:", erro);
          return null;
        });
    }

    return promessaIndice;
  }

  function criarFoto(candidatura, destaque = false) {
    const nome =
      candidatura.nomeUrna ||
      candidatura.nome ||
      "Candidatura sem nome informado";

    const moldura = document.createElement("div");
    moldura.className = "foto-candidatura";

    if (destaque) {
      moldura.classList.add("foto-candidatura-destaque");
    }

    const substituto = document.createElement("span");
    substituto.className = "foto-candidatura-substituto";
    substituto.setAttribute("aria-hidden", "true");

    function informarAusencia() {
      substituto.removeAttribute("aria-hidden");
      substituto.setAttribute("role", "img");
      substituto.setAttribute("aria-label", `Foto não disponível para ${nome}`);
    }

    moldura.append(substituto);

    const identificador = String(candidatura.id ?? "").trim();

    if (!/^[0-9]+$/.test(identificador)) {
      informarAusencia();
      return moldura;
    }

    carregarIndice().then((fotos) => {
      const caminhoEsperado =
        `${pastaFotos}${identificador}.jpg`;

      // Se o índice estiver indisponível, tente o caminho determinístico.
      // Uma entrada explicitamente nula representa ausência de foto.
      if (fotos !== null && fotos[identificador] !== caminhoEsperado) {
        informarAusencia();
        return;
      }

      const imagem = document.createElement("img");

      imagem.alt = `Foto de ${nome}`;
      imagem.width = destaque ? 160 : 80;
      imagem.height = destaque ? 200 : 100;
      imagem.loading = destaque ? "eager" : "lazy";
      imagem.decoding = "async";

      imagem.addEventListener(
        "load",
        () => {
          imagem.classList.add("foto-carregada");
          substituto.remove();
        },
        { once: true }
      );

      imagem.addEventListener(
        "error",
        () => {
          imagem.remove();
          informarAusencia();
        },
        { once: true }
      );

      moldura.append(imagem);
      imagem.src = new URL(caminhoEsperado, raizPortal).href;
    });

    return moldura;
  }

  function adicionarAoCartao(cartao, candidatura) {
    if (cartao.querySelector(".cabecalho-cartao-candidatura")) {
      return;
    }

    const titulo = cartao.querySelector("h3, h4");

    if (!titulo) {
      return;
    }

    const cabecalho = document.createElement("div");
    cabecalho.className = "cabecalho-cartao-candidatura";

    titulo.before(cabecalho);

    cabecalho.append(
      criarFoto(candidatura),
      titulo
    );
  }

  function adicionarAosDetalhes(
    titulo,
    descricao,
    candidatura
  ) {
    if (!titulo || !descricao) {
      return;
    }

    const existente = titulo.closest(".cabecalho-perfil");

    if (existente) {
      const fotoAnterior = existente.querySelector(
        ".foto-candidatura"
      );

      if (fotoAnterior) {
        fotoAnterior.replaceWith(
          criarFoto(candidatura, true)
        );
      }

      return;
    }

    const cabecalho = document.createElement("div");
    cabecalho.className = "cabecalho-perfil";

    const textos = document.createElement("div");
    textos.className = "perfil-textos";

    titulo.before(cabecalho);

    textos.append(titulo, descricao);

    cabecalho.append(
      criarFoto(candidatura, true),
      textos
    );
  }

  return {
    criarFoto,
    adicionarAoCartao,
    adicionarAosDetalhes,
  };
})();