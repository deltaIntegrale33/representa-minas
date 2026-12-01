import argparse
import csv
from collections import Counter
from pathlib import Path


def main():
    parser = argparse.ArgumentParser(
        description="Confere os cargos presentes no CSV de candidaturas."
    )
    parser.add_argument("arquivo", type=Path, help="Caminho do CSV do TSE.")
    args = parser.parse_args()

    if not args.arquivo.is_file():
        parser.error(f"Arquivo não encontrado: {args.arquivo}")

    conteudo = args.arquivo.read_bytes()

    try:
        texto = conteudo.decode("utf-8-sig")
        codificacao = "UTF-8"
    except UnicodeDecodeError:
        texto = conteudo.decode("latin-1")
        codificacao = "Latin-1"

    import io

    leitor = csv.DictReader(io.StringIO(texto, newline=""), delimiter=";")
    obrigatorias = {"ANO_ELEICAO", "SG_UF", "DS_CARGO", "SQ_CANDIDATO"}
    faltantes = obrigatorias - set(leitor.fieldnames or [])

    if faltantes:
        parser.error(
            "Colunas obrigatórias ausentes: " + ", ".join(sorted(faltantes))
        )

    cargos = Counter()
    anos = Counter()
    estados = Counter()
    identificadores = set()
    total = 0

    for numero, registro in enumerate(leitor, start=1):
        if None in registro or any(
            valor is None for valor in registro.values()
        ):
            parser.error(
                f"O registro {numero} tem uma quantidade inesperada de campos."
            )

        total += 1
        cargos[registro["DS_CARGO"]] += 1
        anos[registro["ANO_ELEICAO"]] += 1
        estados[registro["SG_UF"]] += 1
        identificadores.add(registro["SQ_CANDIDATO"])

    print(f"Arquivo: {args.arquivo.name}")
    print(f"Codificação utilizada: {codificacao}")
    print(f"Total de registros: {total}")
    print(f"Identificadores distintos de candidatura: {len(identificadores)}")

    print("\nAnos encontrados:")
    for ano, quantidade in sorted(anos.items()):
        print(f"  {ano}: {quantidade}")

    print("\nEstados encontrados:")
    for estado, quantidade in sorted(estados.items()):
        print(f"  {estado}: {quantidade}")

    print("\nRegistros por cargo:")
    for cargo, quantidade in sorted(cargos.items()):
        print(f"  {cargo}: {quantidade}")

def verificar_senado():
    import io

    parser = argparse.ArgumentParser(
        description="Confere os resultados das candidaturas ao Senado."
    )
    parser.add_argument("arquivo", type=Path)
    args = parser.parse_args()

    conteudo = args.arquivo.read_bytes()

    try:
        texto = conteudo.decode("utf-8-sig")
    except UnicodeDecodeError:
        texto = conteudo.decode("latin-1")

    leitor = csv.DictReader(io.StringIO(texto, newline=""), delimiter=";")

    campos = {
        "DS_CARGO",
        "NM_URNA_CANDIDATO",
        "SG_PARTIDO",
        "NR_TURNO",
        "DS_SIT_TOT_TURNO",
    }

    faltantes = campos - set(leitor.fieldnames or [])

    if faltantes:
        print("Colunas ausentes:", ", ".join(sorted(faltantes)))
        return

    resultados = Counter()

    print("\nCandidaturas ao Senado:")
    for registro in leitor:
        if registro["DS_CARGO"].strip() != "SENADOR":
            continue

        nome = registro["NM_URNA_CANDIDATO"]
        partido = registro["SG_PARTIDO"]
        turno = registro["NR_TURNO"]
        resultado = registro["DS_SIT_TOT_TURNO"].strip()

        resultados[resultado] += 1
        print(f"{nome} | {partido} | Turno {turno} | {resultado}")

    print("\nQuantidade por resultado:")
    for resultado, quantidade in sorted(resultados.items()):
        print(f"  {resultado}: {quantidade}")

if __name__ == "__main__":
    main()
    verificar_senado()