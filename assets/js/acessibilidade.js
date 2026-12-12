(() => {
  "use strict";

  const raiz = document.documentElement;
  const chave = "representa-minas:leitura:v1";
  const tamanhos = [90, 100, 110, 120, 130, 140, 150, 175, 200];
  let indice = 1;
  let contraste = false;

  function ler() {
    try {
      const salvo = JSON.parse(localStorage.getItem(chave));
      if (tamanhos.includes(salvo?.fonte)) {
        indice = tamanhos.indexOf(salvo.fonte);
      }
      contraste = salvo?.contraste === true;
    } catch {
      // Os controles funcionam mesmo sem armazenamento local.
    }
  }
  ler();

  function aplicar() {
    raiz.style.fontSize = tamanhos[indice] + "%";
    raiz.classList.toggle("alto-contraste", contraste);
    raiz.classList.toggle("texto-ampliado", indice > 1);
  }

  aplicar();

  function iniciar() {
    const faixa = document.querySelector(".aviso-institucional .container");
    if (!faixa || faixa.querySelector(".leitura")) return;

    const aviso = document.createElement("span");
    aviso.textContent = faixa.textContent.trim();
    const grupo = document.createElement("div");
    grupo.className = "leitura";
    grupo.setAttribute("role", "group");
    grupo.setAttribute("aria-label", "Acessibilidade");

    function botao(texto, nome, acao) {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = texto;
      b.setAttribute("aria-label", nome);
      b.title = nome;
      b.addEventListener("click", () => {
        if (b.getAttribute("aria-disabled") === "true") return;
        acao();
        aplicar();
        atualizar();
        try {
          localStorage.setItem(chave, JSON.stringify({
            fonte: tamanhos[indice], contraste
          }));
        } catch {
          estado.textContent += " Preferências disponíveis só nesta página.";
        }
      });
      grupo.append(b);
      return b;
    }

    const menos = botao("A−", "A− Diminuir texto", () => {
      indice = Math.max(0, indice - 1);
    });
    const mais = botao("A+", "A+ Aumentar texto", () => {
      indice = Math.min(tamanhos.length - 1, indice + 1);
    });
    const alternar = botao("Alto contraste", "Alto contraste", () => {
      contraste = !contraste;
    });
    botao("Restaurar", "Restaurar padrão de leitura", () => {
      indice = 1;
      contraste = false;
    });

    const estado = document.createElement("span");
    estado.className = "somente-leitor";
    estado.setAttribute("role", "status");
    function atualizar() {
      menos.setAttribute("aria-disabled", String(indice === 0));
      mais.setAttribute("aria-disabled", String(indice === tamanhos.length - 1));
      alternar.setAttribute("aria-pressed", String(contraste));
      estado.textContent = "Texto em " + tamanhos[indice] +
        "%. Alto contraste " + (contraste ? "ativado." : "desativado.");
    }

    atualizar();
    window.addEventListener("pageshow", () => {
      ler();
      aplicar();
      atualizar();
    });
    grupo.append(estado);
    faixa.replaceChildren(aviso, grupo);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar, { once: true });
  } else {
    iniciar();
  }
})();
