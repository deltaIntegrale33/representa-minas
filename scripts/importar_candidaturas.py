import argparse
import csv
import io
import json
from collections import Counter
from pathlib import Path


CARGOS = {
    "SENADOR": "senado",
    "DEPUTADO FEDERAL": "deputado-federal",
    "DEPUTADO ESTADUAL": "deputado-estadual",
    "GOVERNADOR": "governo",
    "VICE-GOVERNADOR": "governo",
}

GRUPOS_RESULTADO = {
    "ELEITO": "eleitos",
    "ELEITO POR MÉDIA": "eleitos",
    "ELEITO POR QP": "eleitos",
    "NÃO ELEITO": "nao-eleitos",
    "SUPLENTE": "suplentes",
}

CAMPOS_OBRIGATORIOS = {
    "DT_GERACAO",
    "HH_GERACAO",
    "ANO_ELEICAO",
    "SG_UF",
    "DS_CARGO",
    "SQ_CANDIDATO",
    "NR_CANDIDATO",
    "NM_CANDIDATO",
    "NM_URNA_CANDIDATO",
    "SG_PARTIDO",
    "NR_TURNO",
    "DS_SIT_TOT_TURNO",
}


def limpar(valor):
    texto = (valor or "").strip()
    return None if texto in {"", "#NULO", "#NE"} else texto


def main():
    parser = argparse.ArgumentParser(
        description="Importa candidaturas de Minas Gerais em 2026."
    )
    parser.add_argument(
        "arquivo",
        type=Path,
        help="Caminho do CSV original.",
    )
    args = parser.parse_args()

    if not args.arquivo.is_file():
        parser.error(f"Arquivo não encontrado: {args.arquivo}")

    conteudo = args.arquivo.read_bytes()

    try:
        texto = conteudo.decode("utf-8-sig")
    except UnicodeDecodeError:
        texto = conteudo.decode("latin-1")

    leitor = csv.DictReader(
        io.StringIO(texto, newline=""),
        delimiter=";",
    )

    faltantes = CAMPOS_OBRIGATORIOS - set(leitor.fieldnames or [])

    if faltantes:
        parser.error(
            "Colunas obrigatórias ausentes: "
            + ", ".join(sorted(faltantes))
        )

    bases = {cargo: [] for cargo in CARGOS.values()}
    geracoes = {cargo: set() for cargo in bases}
    identificadores = set()
    contagem_cargos = Counter()

    for numero, registro in enumerate(leitor, start=1):
        if None in registro or any(
            valor is None for valor in registro.values()
        ):
            parser.error(
                f"Quantidade inesperada de campos no registro {numero}."
            )

        cargo_original = registro["DS_CARGO"].strip()

        if (
            registro["ANO_ELEICAO"].strip() != "2026"
            or registro["SG_UF"].strip() != "MG"
            or cargo_original not in CARGOS
        ):
            continue

        if registro["NR_TURNO"].strip() != "1":
            parser.error(
                f"Turno inesperado no registro {numero}: "
                f"{registro['NR_TURNO']}. "
                "Esta versão do importador aceita apenas registros "
                "do primeiro turno. Nenhum JSON foi atualizado."
            )

        identificador = limpar(registro["SQ_CANDIDATO"])

        if identificador is None:
            parser.error(
                f"Identificador ausente no registro {numero}."
            )

        if identificador in identificadores:
            parser.error(
                f"Identificador repetido: {identificador}"
            )

        identificadores.add(identificador)

        cargo = CARGOS[cargo_original]
        resultado = limpar(registro["DS_SIT_TOT_TURNO"])

        bases[cargo].append(
            {
                "id": identificador,
                "ano": 2026,
                "uf": "MG",
                "cargo": cargo,
                "cargoDescricao": cargo_original,
                "turno": 1,
                "numero": limpar(registro["NR_CANDIDATO"]),
                "nome": limpar(registro["NM_CANDIDATO"]),
                "nomeUrna": limpar(registro["NM_URNA_CANDIDATO"]),
                "partido": limpar(registro["SG_PARTIDO"]),
                "resultado": resultado,
                "grupoResultado": GRUPOS_RESULTADO.get(
                    resultado,
                    "outras-situacoes",
                ),
            }
        )

        contagem_cargos[cargo_original] += 1

        geracoes[cargo].add(
            (
                registro["DT_GERACAO"].strip(),
                registro["HH_GERACAO"].strip(),
            )
        )

    for cargo_original in CARGOS:
        if contagem_cargos[cargo_original] == 0:
            parser.error(
                "Nenhuma candidatura encontrada para "
                f"{cargo_original}."
            )

    pasta_dados = Path(__file__).resolve().parent.parent / "dados"
    pasta_dados.mkdir(parents=True, exist_ok=True)

    for cargo, candidaturas in bases.items():
        candidaturas.sort(
            key=lambda candidatura: (
                candidatura["grupoResultado"] != "eleitos",
                (
                    candidatura["nomeUrna"]
                    or candidatura["nome"]
                    or ""
                ).casefold(),
            )
        )

        dados = {
            "ano": 2026,
            "uf": "MG",
            "cargo": cargo,
            "arquivoOrigem": args.arquivo.name,
            "geracoesArquivo": [
                {"data": data, "hora": hora}
                for data, hora in sorted(geracoes[cargo])
            ],
            "total": len(candidaturas),
            "candidaturas": candidaturas,
        }

        destino = pasta_dados / f"{cargo}-2026.json"
        destino.write_text(
            json.dumps(
                dados,
                ensure_ascii=False,
                indent=2,
            ) + "\n",
            encoding="utf-8",
        )

        contagem = Counter(
            candidatura["grupoResultado"]
            for candidatura in candidaturas
        )

        print(f"\nArquivo gerado: {destino.name}")
        print(f"Total: {len(candidaturas)}")

        for grupo, quantidade in sorted(contagem.items()):
            print(f"  {grupo}: {quantidade}")

        if cargo == "governo":
            print("Por cargo:")

            for cargo_original in (
                "GOVERNADOR",
                "VICE-GOVERNADOR",
            ):
                quantidade = contagem_cargos[cargo_original]
                print(f"  {cargo_original}: {quantidade}")


if __name__ == "__main__":
    main()