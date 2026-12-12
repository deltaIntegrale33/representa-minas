"use strict";

const RedesSociaisCandidaturas = (() => {
  let consultaAtual = 0;

  function prepararLink(registro) {
    if (!registro || typeof registro.url !== "string") {
      return null;
    }

    try {
      const url = new URL(registro.url);

      if (
        !["http:", "https:"].includes(url.protocol) ||
        url.username ||
        url.password
      ) {
        return null;
      }

      return {
        nome:
          typeof registro.nome === "string" && registro.nome.trim()
            ? registro.nome.trim()
            : "Site",
        url: url.href,
        destino: url.hostname + url.pathname,
      };
    } catch {
      return null;
    }
  }

  async function exibir(candidatura) {
    const secao = document.getElementById("secao-redes-sociais");
    const lista = document.getElementById("lista-redes-sociais");
    const aviso = document.getElementById("aviso-redes-sociais");

    if (!secao || !lista || !aviso) {
      console.error(
        "A seção de redes sociais não foi encontrada no HTML."
      );
      return;
    }

    const consulta = ++consultaAtual;

    secao.hidden = true;
    lista.replaceChildren();
    lista.hidden = true;
    aviso.textContent = "";
    aviso.hidden = true;

    try {
      const resposta = await fetch(
        "dados/redes-sociais-2026.json",
        { cache: "no-cache" }
      );

      if (!resposta.ok) {
        throw new Error(
          `Falha ao consultar redes sociais: HTTP ${resposta.status}`
        );
      }

      const dados = await resposta.json();

      if (consulta !== consultaAtual) {
        return;
      }

      if (
        !dados ||
        dados.ano !== 2026 ||
        dados.uf !== "MG" ||
        !dados.candidaturas ||
        typeof dados.candidaturas !== "object" ||
        Array.isArray(dados.candidaturas)
      ) {
        throw new Error(
          "Formato inesperado da base de redes sociais."
        );
      }

      const registro = dados.candidaturas[String(candidatura.id)];

      if (
        !registro ||
        registro.cargo !== candidatura.cargo ||
        !Array.isArray(registro.links)
      ) {
        throw new Error(
          "Redes sociais incompatíveis com a candidatura."
        );
      }

      const fragmento = document.createDocumentFragment();
      const enderecos = new Set();

      for (const original of registro.links) {
        const link = prepararLink(original);

        if (!link || enderecos.has(link.url)) {
          continue;
        }

        enderecos.add(link.url);

        const item = document.createElement("li");

        const ancora = document.createElement("a");
        ancora.className =
          "botao botao-secundario link-rede-social";
        ancora.href = link.url;
        ancora.target = "_blank";
        ancora.rel = "noopener noreferrer";

        ancora.setAttribute(
          "aria-label",
          `${link.nome}: ${link.destino} (abre em nova aba)`
        );

        const nome = document.createElement("span");
        nome.className = "nome-rede-social";
        nome.textContent = link.nome;

        const destino = document.createElement("span");
        destino.className = "destino-rede-social";
        destino.textContent = link.destino;

        ancora.append(nome, destino);
        item.append(ancora);
        fragmento.append(item);
      }

      if (enderecos.size === 0) {
        aviso.textContent =
          "Nenhum link disponível para esta candidatura.";
        aviso.hidden = false;
      } else {
        lista.append(fragmento);
        lista.hidden = false;
      }
    } catch (erro) {
      if (consulta !== consultaAtual) {
        return;
      }

      console.error("Erro ao exibir redes sociais:", erro);

      aviso.textContent =
        "Não foi possível exibir as redes sociais. " +
        "Tente novamente mais tarde.";

      aviso.hidden = false;
    } finally {
      if (consulta === consultaAtual) {
        secao.hidden = false;
      }
    }
  }

  return { exibir };
})();