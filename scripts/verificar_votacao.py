import argparse
import csv
from collections import Counter
from pathlib import Path


CAMPOS_OBRIGATORIOS = {
    "ANO_ELEICAO", "SG_UF", "NR_TURNO", "DS_CARGO",
    "SQ_CANDIDATO", "CD_MUNICIPIO", "NM_MUNICIPIO", "NR_ZONA",
    "QT_VOTOS_NOMINAIS", "QT_VOTOS_NOMINAIS_VALIDOS",
    "NM_TIPO_DESTINACAO_VOTOS",
}


def detectar_codificacao(caminho):
    try:
        with caminho.open(encoding="utf-8-sig") as arquivo:
            while arquivo.read(1024 * 1024):
                pass
        return "utf-8-sig"
    except UnicodeDecodeError:
        return "latin-1"


def ler_quantidade(registro, campo, numero, parser):
    try:
        quantidade = int(registro[campo].strip())
    except ValueError:
        parser.error(
            f"Quantidade inválida em {campo} no registro {numero}: "
            f"{registro[campo]!r}"
        )
    if quantidade < 0:
        parser.error(f"Quantidade negativa em {campo} no registro {numero}.")
    return quantidade


def main():
    parser = argparse.ArgumentParser(
        description="Verifica a base de votação por município e zona."
    )
    parser.add_argument("arquivo", type=Path, help="Caminho do CSV de votação.")
    args = parser.parse_args()
    if not args.arquivo.is_file():
        parser.error(f"Arquivo não encontrado: {args.arquivo}")

    codificacao = detectar_codificacao(args.arquivo)
    anos = Counter()
    estados = Counter()
    cargos_turnos = Counter()
    candidaturas_por_cargo_turno = {}
    municipios = set()
    totais_votos = Counter()
    total_registros = 0
    destinacoes = Counter()
    votos_por_destinacao = Counter()
    validos_por_destinacao = Counter()
    registros_com_diferenca = Counter()

    with args.arquivo.open(encoding=codificacao, newline="") as arquivo:
        leitor = csv.DictReader(arquivo, delimiter=";")
        colunas = leitor.fieldnames or []
        faltantes = CAMPOS_OBRIGATORIOS - set(colunas)
        if faltantes:
            parser.error(
                "Colunas obrigatórias ausentes: " + ", ".join(sorted(faltantes))
                + "\nColunas encontradas: " + ", ".join(colunas)
            )

        print(f"Arquivo: {args.arquivo.name}")
        print(f"Codificação utilizada: {codificacao}")
        print("\nColunas encontradas:")
        for coluna in colunas:
            print(f"  {coluna}")

        for numero, registro in enumerate(leitor, start=1):
            if None in registro or any(v is None for v in registro.values()):
                parser.error(f"Quantidade inesperada de campos no registro {numero}.")

            ano = registro["ANO_ELEICAO"].strip()
            estado = registro["SG_UF"].strip()
            cargo = registro["DS_CARGO"].strip()
            turno = registro["NR_TURNO"].strip()
            identificador = registro["SQ_CANDIDATO"].strip()
            municipio = registro["CD_MUNICIPIO"].strip()
            votos = ler_quantidade(registro, "QT_VOTOS_NOMINAIS", numero, parser)
            votos_validos = ler_quantidade(
                registro, "QT_VOTOS_NOMINAIS_VALIDOS", numero, parser
            )
            destinacao = registro["NM_TIPO_DESTINACAO_VOTOS"].strip()
            if destinacao in {"", "#NULO", "#NE"}:
                destinacao = "Não informada"

            chave = (cargo, turno)
            chave_destinacao = (cargo, turno, destinacao)
            destinacoes[chave_destinacao] += 1
            votos_por_destinacao[chave_destinacao] += votos
            validos_por_destinacao[chave_destinacao] += votos_validos
            if votos != votos_validos:
                registros_com_diferenca[chave_destinacao] += 1

            total_registros += 1
            anos[ano] += 1
            estados[estado] += 1
            cargos_turnos[chave] += 1
            totais_votos[chave] += votos
            municipios.add((estado, municipio))
            candidaturas_por_cargo_turno.setdefault(chave, set()).add(identificador)

    print(f"\nTotal de registros: {total_registros}")
    print(f"Municípios distintos: {len(municipios)}")
    print("\nAnos encontrados:")
    for ano, quantidade in sorted(anos.items()):
        print(f"  {ano}: {quantidade}")
    print("\nEstados encontrados:")
    for estado, quantidade in sorted(estados.items()):
        print(f"  {estado}: {quantidade}")
    print("\nRegistros por cargo e turno:")
    for chave, quantidade in sorted(cargos_turnos.items()):
        cargo, turno = chave
        print(f"\n  {cargo} | Turno {turno}")
        print(f"    Registros: {quantidade}")
        print(f"    Identificadores distintos: {len(candidaturas_por_cargo_turno[chave])}")
        print(f"    Soma de QT_VOTOS_NOMINAIS: {totais_votos[chave]}")

    print("\nComparação por destinação dos votos:")
    for chave, quantidade in sorted(destinacoes.items()):
        cargo, turno, destinacao = chave
        print(f"\n  {cargo} | Turno {turno} | {destinacao}")
        print(f"    Registros: {quantidade}")
        print(f"    Votos nominais: {votos_por_destinacao[chave]}")
        print(f"    Votos nominais válidos: {validos_por_destinacao[chave]}")
        print(
            "    Registros com diferença entre as quantidades: "
            f"{registros_com_diferenca[chave]}"
        )
    print(
        "\nVerificação concluída. As somas acima são diagnósticas; "
        "ainda não foram validadas como totais para exibição no site."
    )


if __name__ == "__main__":
    main()
