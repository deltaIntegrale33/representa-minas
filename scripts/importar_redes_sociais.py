import argparse
import csv
import io
import json
import re
from collections import Counter
from pathlib import Path
from urllib.parse import urlsplit, urlunsplit


CARGOS = (
    "governo",
    "senado",
    "deputado-federal",
    "deputado-estadual",
)

CAMPOS = {
    "AA_ELEICAO",
    "SG_UF",
    "SQ_CANDIDATO",
    "DS_URL",
}

VAZIOS = {"", "#NULO", "#NE"}

REDES = {
    "instagram.com": "Instagram",
    "facebook.com": "Facebook",
    "fb.com": "Facebook",
    "tiktok.com": "TikTok",
    "kwai.com": "Kwai",
    "youtube.com": "YouTube",
    "youtu.be": "YouTube",
    "x.com": "X",
    "twitter.com": "X",
    "threads.net": "Threads",
    "threads.com": "Threads",
    "linkedin.com": "LinkedIn",
    "wa.me": "WhatsApp",
    "whatsapp.com": "WhatsApp",
    "t.me": "Telegram",
    "telegram.me": "Telegram",
    "bsky.app": "Bluesky",
    "linktr.ee": "Linktree",
}


def preparar_link(valor):
    texto = valor.strip()

    if texto.upper() in VAZIOS:
        return None

    if any(
        caractere.isspace()
        or ord(caractere) < 32
        or ord(caractere) == 127
        for caractere in texto
    ):
        return None

    if any(caractere in texto for caractere in ('\\', '<', '>', '"')):
        return None

    if texto.startswith("//"):
        texto = "https:" + texto
    elif not re.match(r"^[a-z][a-z0-9+.-]*:", texto, re.I):
        texto = "https://" + texto

    try:
        partes = urlsplit(texto)

        if partes.scheme.lower() not in {"http", "https"}:
            return None

        if partes.username is not None or partes.password is not None:
            return None

        host = (
            (partes.hostname or "")
            .encode("idna")
            .decode("ascii")
            .lower()
        )

        etiquetas = host.split(".")

        if len(etiquetas) < 2 or etiquetas[-1].isdigit():
            return None

        if etiquetas[-1] in {
            "localhost",
            "local",
            "internal",
            "test",
            "invalid",
        }:
            return None

        if not all(
            re.fullmatch(
                r"[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?",
                etiqueta,
            )
            for etiqueta in etiquetas
        ):
            return None

        porta = partes.port

        if porta is not None and porta not in {80, 443}:
            return None

    except (ValueError, UnicodeError):
        return None

    autoridade = host if porta is None else f"{host}:{porta}"

    url = urlunsplit(
        (
            partes.scheme.lower(),
            autoridade,
            partes.path,
            partes.query,
            partes.fragment,
        )
    )

    nome = "Site"

    for dominio, rotulo in REDES.items():
        if host == dominio or host.endswith("." + dominio):
            nome = rotulo
            break

    return {
        "nome": nome,
        "url": url,
    }


def importar(arquivo, projeto):
    candidaturas = {}

    for cargo in CARGOS:
        caminho = projeto / "dados" / f"{cargo}-2026.json"

        base = json.loads(
            caminho.read_text(encoding="utf-8-sig")
        )

        if (
            base.get("ano") != 2026
            or base.get("uf") != "MG"
            or base.get("cargo") != cargo
            or not isinstance(base.get("candidaturas"), list)
        ):
            raise ValueError(
                f"Base de candidaturas inválida: {caminho.name}"
            )

        for pessoa in base["candidaturas"]:
            identificador = str(pessoa["id"])

            if not re.fullmatch(r"[0-9]+", identificador):
                raise ValueError(
                    "Identificador de candidatura inválido."
                )

            if identificador in candidaturas:
                raise ValueError(
                    f"Identificador repetido: {identificador}"
                )

            candidaturas[identificador] = {
                "cargo": cargo,
                "links": [],
                "registrosParaRevisao": 0,
            }

    conteudo = arquivo.read_bytes()

    try:
        texto = conteudo.decode("utf-8-sig")
        codificacao = "utf-8-sig"
    except UnicodeDecodeError:
        texto = conteudo.decode("latin-1")
        codificacao = "latin-1"

    leitor = csv.DictReader(
        io.StringIO(texto, newline=""),
        delimiter=";",
    )

    faltantes = CAMPOS - set(leitor.fieldnames or [])

    if faltantes:
        raise ValueError(
            "Colunas ausentes: " + ", ".join(sorted(faltantes))
        )

    contagem = Counter()
    vistos = set()

    for numero, registro in enumerate(leitor, start=1):
        if None in registro or any(
            valor is None for valor in registro.values()
        ):
            raise ValueError(
                f"Quantidade inesperada de campos no registro {numero}."
            )

        contagem["lidos"] += 1

        if (
            registro["AA_ELEICAO"].strip() != "2026"
            or registro["SG_UF"].strip() != "MG"
        ):
            contagem["outros_recortes"] += 1
            continue

        identificador = registro["SQ_CANDIDATO"].strip()

        if identificador not in candidaturas:
            contagem["fora_cadastro"] += 1
            continue

        contagem["no_cadastro"] += 1

        valor = registro["DS_URL"].strip()

        if valor.upper() in VAZIOS:
            contagem["vazios"] += 1
            continue

        link = preparar_link(valor)

        if link is None:
            candidaturas[identificador]["registrosParaRevisao"] += 1
            contagem["revisao"] += 1
            continue

        chave = (identificador, link["url"])

        if chave in vistos:
            contagem["duplicados"] += 1
            continue

        vistos.add(chave)
        candidaturas[identificador]["links"].append(link)
        contagem["links"] += 1

    if not contagem["no_cadastro"] or not contagem["links"]:
        raise ValueError(
            "Nenhum link aproveitável foi encontrado para o cadastro atual."
        )

    for pessoa in candidaturas.values():
        pessoa["links"].sort(
            key=lambda link: (link["nome"], link["url"])
        )

    com_links = sum(
        bool(pessoa["links"])
        for pessoa in candidaturas.values()
    )

    dados = {
        "ano": 2026,
        "uf": "MG",
        "fonte": "TSE — redes sociais declaradas nas eleições de 2026",
        "arquivoOrigem": arquivo.name,
        "totalCandidaturas": len(candidaturas),
        "comLinks": com_links,
        "semLinks": len(candidaturas) - com_links,
        "resumoImportacao": dict(contagem),
        "candidaturas": candidaturas,
    }

    destino = projeto / "dados" / "redes-sociais-2026.json"
    temporario = destino.with_suffix(".json.tmp")

    temporario.write_text(
        json.dumps(dados, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )

    temporario.replace(destino)

    print(f"Codificação: {codificacao}")
    print(f"Arquivo gerado: {destino}")
    print(f"Candidaturas cadastradas: {len(candidaturas)}")
    print(f"Candidaturas com links: {com_links}")
    print(
        "Candidaturas sem links aproveitáveis: "
        f"{len(candidaturas) - com_links}"
    )
    print(f"Links importados: {contagem['links']}")
    print(f"Links duplicados ignorados: {contagem['duplicados']}")
    print(f"Registros para revisão: {contagem['revisao']}")
    print(f"Registros vazios: {contagem['vazios']}")
    print(f"Registros fora do cadastro: {contagem['fora_cadastro']}")
    print(
        "Registros de outros anos ou estados: "
        f"{contagem['outros_recortes']}"
    )


def main():
    parser = argparse.ArgumentParser(
        description="Importa redes sociais de MG em 2026."
    )

    parser.add_argument(
        "arquivo",
        type=Path,
        help="Caminho do CSV de redes sociais.",
    )

    parser.add_argument(
        "--projeto",
        type=Path,
        default=Path(__file__).resolve().parent.parent,
    )

    args = parser.parse_args()

    try:
        importar(args.arquivo, args.projeto)
    except (OSError, ValueError, KeyError, TypeError, csv.Error) as erro:
        parser.error(str(erro))


if __name__ == "__main__":
    main()