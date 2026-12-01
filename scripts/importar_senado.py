import argparse
import csv
import io
import json
from collections import Counter
from pathlib import Path


def limpar(valor):
    texto = (valor or "").strip()

    if texto in {"", "#NULO", "#NE"}:
        return None

    return texto


def main():
    parser = argparse.ArgumentParser(
        description="Gera os dados das candidaturas ao Senado por MG em 2026."
    )
    parser.add_argument(
        "arquivo",
        type=Path,
        help="Caminho do CSV original de candidaturas.",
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

    campos_obrigatorios = {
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

    faltantes = campos_obrigatorios - set(leitor.fieldnames or [])

    if faltantes:
        parser.error(
            "Colunas obrigatórias ausentes: "
            + ", ".join(sorted(faltantes))
        )

    grupos_resultado = {
        "ELEITO": "eleitos",
        "NÃO ELEITO": "nao-eleitos",
        "SUPLENTE": "suplentes",
    }

    candidaturas = []
    identificadores = set()
    geracoes = set()

    for numero, registro in enumerate(leitor, start=1):
        if None in registro or any(
            valor is None for valor in registro.values()
        ):
            parser.error(
                f"Quantidade inesperada de campos no registro {numero}."
            )

        if (
            registro["ANO_ELEICAO"].strip() != "2026"
            or registro["SG_UF"].strip() != "MG"
            or registro["DS_CARGO"].strip() != "SENADOR"
        ):
            continue

        if registro["NR_TURNO"].strip() != "1":
            parser.error(
                f"Turno inesperado em uma candidatura ao Senado "
                f"no registro {numero}."
            )

        identificador = limpar(registro["SQ_CANDIDATO"])

        if identificador is None:
            parser.error(
                f"Candidatura sem identificador no registro {numero}."
            )

        if identificador in identificadores:
            parser.error(
                f"Identificador repetido entre as candidaturas "
                f"selecionadas: {identificador}"
            )

        identificadores.add(identificador)

        resultado = limpar(registro["DS_SIT_TOT_TURNO"])
        grupo = grupos_resultado.get(resultado, "outras-situacoes")

        candidaturas.append(
            {
                "id": identificador,
                "ano": 2026,
                "uf": "MG",
                "cargo": "senado",
                "turno": 1,
                "numero": limpar(registro["NR_CANDIDATO"]),
                "nome": limpar(registro["NM_CANDIDATO"]),
                "nomeUrna": limpar(registro["NM_URNA_CANDIDATO"]),
                "partido": limpar(registro["SG_PARTIDO"]),
                "resultado": resultado,
                "grupoResultado": grupo,
            }
        )

        geracoes.add(
            (
                registro["DT_GERACAO"].strip(),
                registro["HH_GERACAO"].strip(),
            )
        )

    if not candidaturas:
        parser.error(
            "Nenhuma candidatura ao Senado por MG em 2026 foi encontrada."
        )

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
        "cargo": "senado",
        "arquivoOrigem": args.arquivo.name,
        "geracoesArquivo": [
            {"data": data, "hora": hora}
            for data, hora in sorted(geracoes)
        ],
        "total": len(candidaturas),
        "candidaturas": candidaturas,
    }

    raiz_projeto = Path(__file__).resolve().parent.parent
    destino = raiz_projeto / "dados" / "senado-2026.json"
    destino.parent.mkdir(parents=True, exist_ok=True)

    destino.write_text(
        json.dumps(dados, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )

    contagem = Counter(
        candidatura["resultado"] or "Sem resultado informado"
        for candidatura in candidaturas
    )

    print(f"Arquivo gerado: {destino}")
    print(f"Total de candidaturas: {len(candidaturas)}")

    for resultado, quantidade in sorted(contagem.items()):
        print(f"  {resultado}: {quantidade}")


if __name__ == "__main__":
    main()