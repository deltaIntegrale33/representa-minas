import argparse
import json
import re
import shutil
from pathlib import Path


GRUPOS = (
    "governo",
    "senado",
    "deputado-federal",
    "deputado-estadual",
)

PADRAO_FOTO = re.compile(
    r"^FMG([0-9]+)_div\.jpg$",
    re.IGNORECASE,
)


def carregar_candidaturas(pasta_dados, parser):
    candidaturas = {}

    for grupo in GRUPOS:
        caminho = pasta_dados / f"{grupo}-2026.json"

        if not caminho.is_file():
            parser.error(
                f"Cadastro não encontrado: {caminho}"
            )

        try:
            dados = json.loads(
                caminho.read_text(encoding="utf-8-sig")
            )
        except (OSError, UnicodeError, json.JSONDecodeError) as erro:
            parser.error(
                f"Não foi possível ler {caminho.name}: {erro}"
            )

        if (
            not isinstance(dados, dict)
            or dados.get("ano") != 2026
            or dados.get("uf") != "MG"
            or dados.get("cargo") != grupo
            or not isinstance(dados.get("candidaturas"), list)
        ):
            parser.error(
                f"Cadastro incompatível: {caminho.name}"
            )

        for candidatura in dados["candidaturas"]:
            if not isinstance(candidatura, dict):
                parser.error(
                    f"Candidatura inválida em {caminho.name}"
                )

            identificador = candidatura.get("id")

            if (
                not isinstance(identificador, str)
                or not identificador.isascii()
                or not identificador.isdecimal()
            ):
                parser.error(
                    f"Identificador inválido em {caminho.name}"
                )

            if identificador in candidaturas:
                parser.error(
                    f"Identificador repetido: {identificador}"
                )

            candidaturas[identificador] = candidatura

    if not candidaturas:
        parser.error("Nenhuma candidatura encontrada nos cadastros.")

    return candidaturas


def main():
    parser = argparse.ArgumentParser(
        description=(
            "Importa fotos de candidaturas de Minas Gerais "
            "nas eleições de 2026."
        )
    )

    parser.add_argument(
        "pasta",
        type=Path,
        help="Pasta extraída do ZIP de fotos do TSE.",
    )

    parser.add_argument(
        "--projeto",
        type=Path,
        default=Path(__file__).resolve().parent.parent,
        help="Pasta raiz do projeto.",
    )

    args = parser.parse_args()

    if not args.pasta.is_dir():
        parser.error(
            f"Pasta de fotos não encontrada: {args.pasta}"
        )

    projeto = args.projeto.resolve()
    pasta_dados = projeto / "dados"

    candidaturas = carregar_candidaturas(
        pasta_dados,
        parser,
    )

    fotos_encontradas = {}
    fotos_fora_cadastro = 0
    arquivos_fora_padrao = 0

    for caminho in sorted(args.pasta.rglob("*")):
        if not caminho.is_file():
            continue

        correspondencia = PADRAO_FOTO.fullmatch(
            caminho.name
        )

        if correspondencia is None:
            arquivos_fora_padrao += 1
            continue

        identificador = correspondencia.group(1)

        if identificador not in candidaturas:
            fotos_fora_cadastro += 1
            continue

        if identificador in fotos_encontradas:
            parser.error(
                "Mais de uma foto encontrada para "
                f"{identificador}. Nenhuma foto foi copiada."
            )

        with caminho.open("rb") as arquivo:
            assinatura = arquivo.read(3)

        if assinatura != b"\xff\xd8\xff":
            parser.error(
                f"O arquivo {caminho.name} não possui "
                "a assinatura esperada de um JPEG."
            )

        fotos_encontradas[identificador] = caminho

    if not fotos_encontradas:
        parser.error(
            "Nenhuma foto corresponde aos identificadores "
            "dos cadastros do projeto."
        )

    pasta_destino = (
        projeto
        / "assets"
        / "img"
        / "candidatos"
        / "2026"
    )

    pasta_destino.mkdir(
        parents=True,
        exist_ok=True,
    )

    indice_fotos = {}
    sem_foto = []

    for identificador, candidatura in sorted(
        candidaturas.items()
    ):
        origem = fotos_encontradas.get(identificador)

        if origem is None:
            indice_fotos[identificador] = None
            sem_foto.append(candidatura)
            continue

        nome_destino = f"{identificador}.jpg"
        destino = pasta_destino / nome_destino

        if origem.resolve() != destino.resolve():
            temporario = destino.with_suffix(".jpg.tmp")
            shutil.copyfile(origem, temporario)
            temporario.replace(destino)

        indice_fotos[identificador] = (
            "assets/img/candidatos/2026/"
            f"{nome_destino}"
        )

    dados_fotos = {
        "ano": 2026,
        "uf": "MG",
        "fonte": "TSE",
        "totalCandidaturas": len(candidaturas),
        "comFoto": len(fotos_encontradas),
        "semFoto": len(sem_foto),
        "fotos": indice_fotos,
    }

    destino_indice = pasta_dados / "fotos-2026.json"
    indice_temporario = destino_indice.with_suffix(".json.tmp")

    indice_temporario.write_text(
        json.dumps(
            dados_fotos,
            ensure_ascii=False,
            indent=2,
        ) + "\n",
        encoding="utf-8",
    )

    indice_temporario.replace(destino_indice)

    print(f"Pasta das fotos: {pasta_destino}")
    print(f"Índice gerado: {destino_indice}")
    print(f"Candidaturas cadastradas: {len(candidaturas)}")
    print(f"Candidaturas com foto: {len(fotos_encontradas)}")
    print(f"Candidaturas sem foto: {len(sem_foto)}")
    print(f"Fotos fora do cadastro: {fotos_fora_cadastro}")
    print(f"Arquivos fora do padrão: {arquivos_fora_padrao}")

    if sem_foto:
        print("\nCandidaturas sem foto:")

        for candidatura in sem_foto:
            nome = (
                candidatura.get("nomeUrna")
                or candidatura.get("nome")
                or "Nome não informado"
            )

            print(
                f"  {candidatura['id']} | {nome}"
            )

    print(
        "\nImportação concluída. "
        "Os arquivos originais foram preservados."
    )


if __name__ == "__main__":
    main()