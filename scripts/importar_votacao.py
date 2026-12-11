import argparse
import csv
import json
import sqlite3
import tempfile
from collections import Counter
from pathlib import Path


CARGOS = {
    "GOVERNADOR": "governo",
    "SENADOR": "senado",
    "DEPUTADO FEDERAL": "deputado-federal",
    "DEPUTADO ESTADUAL": "deputado-estadual",
}

CAMPOS_OBRIGATORIOS = {
    "ANO_ELEICAO",
    "SG_UF",
    "CD_ELEICAO",
    "NR_TURNO",
    "DS_CARGO",
    "SQ_CANDIDATO",
    "CD_MUNICIPIO",
    "NM_MUNICIPIO",
    "NR_ZONA",
    "ST_VOTO_EM_TRANSITO",
    "QT_VOTOS_NOMINAIS",
    "QT_VOTOS_NOMINAIS_VALIDOS",
    "NM_TIPO_DESTINACAO_VOTOS",
    "DT_GERACAO",
    "HH_GERACAO",
}


def detectar_codificacao(caminho):
    try:
        with caminho.open(encoding="utf-8-sig") as arquivo:
            while arquivo.read(1024 * 1024):
                pass

        return "utf-8-sig"
    except UnicodeDecodeError:
        return "latin-1"


def salvar_json(caminho, dados):
    temporario = caminho.with_suffix(".json.tmp")

    temporario.write_text(
        json.dumps(
            dados,
            ensure_ascii=False,
            indent=2,
        ) + "\n",
        encoding="utf-8",
    )

    temporario.replace(caminho)


def carregar_cadastro(pasta_dados, parser):
    cadastro = {}

    for grupo in CARGOS.values():
        caminho = pasta_dados / f"{grupo}-2026.json"

        if not caminho.is_file():
            parser.error(
                f"Base de candidaturas não encontrada: {caminho}"
            )

        try:
            base = json.loads(
                caminho.read_text(encoding="utf-8-sig")
            )
        except (OSError, UnicodeError, json.JSONDecodeError) as erro:
            parser.error(
                f"Não foi possível ler {caminho.name}: {erro}"
            )

        if not isinstance(base, dict):
            parser.error(
                f"Formato inesperado em {caminho.name}"
            )

        if (
            base.get("ano") != 2026
            or base.get("uf") != "MG"
            or base.get("cargo") != grupo
        ):
            parser.error(
                f"Metadados inesperados em {caminho.name}"
            )

        candidaturas = base.get("candidaturas")

        if not isinstance(candidaturas, list) or not candidaturas:
            parser.error(
                f"Lista de candidaturas inválida em {caminho.name}"
            )

        for candidatura in candidaturas:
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

            if identificador in cadastro:
                parser.error(
                    f"Identificador repetido no cadastro: {identificador}"
                )

            if candidatura.get("cargo") != grupo:
                parser.error(
                    f"Grupo incorreto para {identificador}"
                )

            descricao = candidatura.get("cargoDescricao")

            if not isinstance(descricao, str) or not descricao.strip():
                parser.error(
                    f"Cargo não informado para {identificador}. "
                    "Execute novamente importar_candidaturas.py "
                    "para atualizar os cadastros."
                )

            cadastro[identificador] = candidatura

    return cadastro


def main():
    parser = argparse.ArgumentParser(
        description=(
            "Importa votos de MG em 2026 por candidatura, "
            "turno e município."
        )
    )

    parser.add_argument(
        "arquivo",
        type=Path,
        help="CSV de votação por município e zona.",
    )

    parser.add_argument(
        "--projeto",
        type=Path,
        default=Path(__file__).resolve().parent.parent,
        help=(
            "Pasta do projeto. Por padrão, utiliza a pasta "
            "acima de scripts."
        ),
    )

    args = parser.parse_args()

    if not args.arquivo.is_file():
        parser.error(
            f"Arquivo não encontrado: {args.arquivo}"
        )

    pasta_dados = args.projeto.resolve() / "dados"
    cadastro = carregar_cadastro(pasta_dados, parser)
    codificacao = detectar_codificacao(args.arquivo)

    geracoes = set()
    municipios = {}
    eleicoes = {}
    desconhecidos = Counter()
    registros = 0
    ignorados = 0

    print(f"Arquivo: {args.arquivo.name}")
    print(f"Codificação utilizada: {codificacao}")
    print(f"Candidaturas no cadastro: {len(cadastro)}")
    print("Iniciando leitura da votação.", flush=True)

    with tempfile.TemporaryDirectory(
        prefix="representa-minas-votos-"
    ) as pasta_temporaria:
        banco_temporario = (
            Path(pasta_temporaria) / "votos.sqlite"
        )

        conexao = sqlite3.connect(
            str(banco_temporario)
        )

        try:
            conexao.execute(
                """
                CREATE TABLE votos (
                    candidato TEXT NOT NULL,
                    turno INTEGER NOT NULL,
                    municipio TEXT NOT NULL,
                    zona TEXT NOT NULL,
                    transito TEXT NOT NULL,
                    destinacao TEXT NOT NULL,
                    nominais INTEGER NOT NULL,
                    validos INTEGER NOT NULL,
                    PRIMARY KEY (
                        candidato,
                        turno,
                        municipio,
                        zona,
                        transito,
                        destinacao
                    )
                ) WITHOUT ROWID
                """
            )

            with args.arquivo.open(
                encoding=codificacao,
                newline="",
            ) as arquivo:
                leitor = csv.DictReader(
                    arquivo,
                    delimiter=";",
                )

                faltantes = (
                    CAMPOS_OBRIGATORIOS
                    - set(leitor.fieldnames or [])
                )

                if faltantes:
                    parser.error(
                        "Colunas ausentes: "
                        + ", ".join(sorted(faltantes))
                    )

                for numero, linha in enumerate(
                    leitor,
                    start=1,
                ):
                    if None in linha or any(
                        valor is None
                        for valor in linha.values()
                    ):
                        parser.error(
                            "Quantidade inesperada de campos "
                            f"no registro {numero}."
                        )

                    if (
                        linha["ANO_ELEICAO"].strip() != "2026"
                        or linha["SG_UF"].strip() != "MG"
                    ):
                        parser.error(
                            "Ano ou estado inesperado "
                            f"no registro {numero}."
                        )

                    cargo = linha["DS_CARGO"].strip().upper()

                    if cargo not in CARGOS:
                        ignorados += 1
                        continue

                    identificador = (
                        linha["SQ_CANDIDATO"].strip()
                    )

                    if (
                        not identificador.isascii()
                        or not identificador.isdecimal()
                    ):
                        parser.error(
                            "Identificador inválido "
                            f"no registro {numero}."
                        )

                    if identificador not in cadastro:
                        desconhecidos[identificador] += 1
                        continue

                    candidato = cadastro[identificador]

                    cargo_cadastro = (
                        candidato["cargoDescricao"]
                        .strip()
                        .upper()
                    )

                    if cargo_cadastro != cargo:
                        parser.error(
                            "Cargo divergente para a candidatura "
                            f"{identificador}."
                        )

                    try:
                        turno = int(
                            linha["NR_TURNO"].strip()
                        )

                        nominais = int(
                            linha["QT_VOTOS_NOMINAIS"].strip()
                        )

                        validos = int(
                            linha["QT_VOTOS_NOMINAIS_VALIDOS"].strip()
                        )
                    except ValueError:
                        parser.error(
                            "Turno ou quantidade inválida "
                            f"no registro {numero}."
                        )

                    if (
                        turno not in (1, 2)
                        or not 0 <= validos <= nominais
                    ):
                        parser.error(
                            "Turno ou relação de votos inesperada "
                            f"no registro {numero}."
                        )

                    chave_eleicao = (cargo, turno)
                    eleicao = linha["CD_ELEICAO"].strip()

                    if (
                        chave_eleicao in eleicoes
                        and eleicoes[chave_eleicao] != eleicao
                    ):
                        parser.error(
                            "Mais de uma eleição encontrada "
                            "para o mesmo cargo e turno."
                        )

                    eleicoes[chave_eleicao] = eleicao

                    municipio = (
                        linha["CD_MUNICIPIO"].strip()
                    )

                    nome_municipio = (
                        linha["NM_MUNICIPIO"].strip()
                    )

                    if (
                        not municipio.isdecimal()
                        or not nome_municipio
                    ):
                        parser.error(
                            "Município inválido "
                            f"no registro {numero}."
                        )

                    if (
                        municipio in municipios
                        and municipios[municipio] != nome_municipio
                    ):
                        parser.error(
                            "Nomes divergentes para o município "
                            f"{municipio}."
                        )

                    municipios[municipio] = nome_municipio

                    destinacao = (
                        linha["NM_TIPO_DESTINACAO_VOTOS"].strip()
                    )

                    if destinacao in {"", "#NULO", "#NE"}:
                        destinacao = "Não informada"

                    zona = linha["NR_ZONA"].strip()

                    transito = (
                        linha["ST_VOTO_EM_TRANSITO"].strip()
                    )

                    try:
                        conexao.execute(
                            """
                            INSERT INTO votos (
                                candidato,
                                turno,
                                municipio,
                                zona,
                                transito,
                                destinacao,
                                nominais,
                                validos
                            )
                            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                            """,
                            (
                                identificador,
                                turno,
                                municipio,
                                zona,
                                transito,
                                destinacao,
                                nominais,
                                validos,
                            ),
                        )
                    except sqlite3.IntegrityError:
                        parser.error(
                            "Registro repetido para candidato, "
                            "turno, município, zona, trânsito "
                            f"e destinação na posição {numero}. "
                            "Nenhum JSON foi gerado nesta execução."
                        )

                    geracoes.add(
                        (
                            linha["DT_GERACAO"].strip(),
                            linha["HH_GERACAO"].strip(),
                        )
                    )

                    registros += 1

                    if registros % 200000 == 0:
                        conexao.commit()

                        print(
                            f"Registros processados: {registros}",
                            flush=True,
                        )

            conexao.commit()

            if desconhecidos:
                amostra = ", ".join(
                    sorted(desconhecidos)[:10]
                )

                parser.error(
                    f"Há {len(desconhecidos)} identificadores "
                    "da votação ausentes do cadastro. "
                    f"Exemplos: {amostra}. "
                    "Nenhum JSON foi gerado nesta execução."
                )

            if registros == 0:
                parser.error(
                    "Nenhum registro de votação compatível "
                    "foi encontrado."
                )

            destino = (
                pasta_dados / "votacao" / "2026"
            )

            destino.mkdir(
                parents=True,
                exist_ok=True,
            )

            indice = {
                "ano": 2026,
                "uf": "MG",
                "arquivoOrigem": args.arquivo.name,
                "geracoesArquivo": [
                    {
                        "data": data,
                        "hora": hora,
                    }
                    for data, hora in sorted(geracoes)
                ],
                "registrosImportados": registros,
                "registrosDeOutrosCargos": ignorados,
                "municipios": len(municipios),
                "candidaturas": {},
            }

            contagem = Counter()
            totais = Counter()

            print(
                "\nLeitura concluída. Gerando os arquivos JSON.",
                flush=True,
            )

            for identificador, candidato in sorted(
                cadastro.items()
            ):
                consulta_turnos = conexao.execute(
                    """
                    SELECT DISTINCT turno
                    FROM votos
                    WHERE candidato = ?
                    ORDER BY turno
                    """,
                    (identificador,),
                )

                turnos = [
                    registro[0]
                    for registro in consulta_turnos
                ]

                grupo = candidato["cargo"]

                if not turnos:
                    indice["candidaturas"][identificador] = {
                        "cargo": grupo,
                        "status": "sem-registros",
                        "arquivo": None,
                    }

                    contagem[(grupo, "sem-registros")] += 1
                    continue

                dados = {
                    "id": identificador,
                    "ano": 2026,
                    "uf": "MG",
                    "cargo": grupo,
                    "cargoDescricao": candidato["cargoDescricao"],
                    "arquivoOrigem": args.arquivo.name,
                    "turnos": [],
                }

                for turno in turnos:
                    linhas = conexao.execute(
                        """
                        SELECT
                            municipio,
                            destinacao,
                            SUM(nominais),
                            SUM(validos)
                        FROM votos
                        WHERE candidato = ?
                          AND turno = ?
                        GROUP BY municipio, destinacao
                        """,
                        (
                            identificador,
                            turno,
                        ),
                    )

                    por_municipio = {}
                    por_destinacao = {}

                    for (
                        codigo,
                        destinacao,
                        nominais,
                        validos,
                    ) in linhas:
                        item = por_municipio.setdefault(
                            codigo,
                            {
                                "codigoTse": codigo,
                                "nome": municipios[codigo],
                                "votosNominais": 0,
                                "votosValidos": 0,
                                "destinacoes": [],
                            },
                        )

                        item["votosNominais"] += nominais
                        item["votosValidos"] += validos

                        item["destinacoes"].append(
                            {
                                "descricao": destinacao,
                                "votosNominais": nominais,
                                "votosValidos": validos,
                            }
                        )

                        total_destinacao = (
                            por_destinacao.setdefault(
                                destinacao,
                                [0, 0],
                            )
                        )

                        total_destinacao[0] += nominais
                        total_destinacao[1] += validos

                    lista_municipios = sorted(
                        por_municipio.values(),
                        key=lambda municipio: (
                            -municipio["votosNominais"],
                            municipio["nome"],
                        ),
                    )

                    total_nominais = sum(
                        municipio["votosNominais"]
                        for municipio in lista_municipios
                    )

                    total_validos = sum(
                        municipio["votosValidos"]
                        for municipio in lista_municipios
                    )

                    cargo_original = (
                        candidato["cargoDescricao"]
                        .strip()
                        .upper()
                    )

                    dados["turnos"].append(
                        {
                            "turno": turno,
                            "codigoEleicao": eleicoes[
                                (cargo_original, turno)
                            ],
                            "votosNominais": total_nominais,
                            "votosValidos": total_validos,
                            "destinacoes": [
                                {
                                    "descricao": descricao,
                                    "votosNominais": valores[0],
                                    "votosValidos": valores[1],
                                }
                                for descricao, valores
                                in sorted(por_destinacao.items())
                            ],
                            "municipios": lista_municipios,
                        }
                    )

                    totais[
                        (grupo, turno, "nominais")
                    ] += total_nominais

                    totais[
                        (grupo, turno, "válidos")
                    ] += total_validos

                salvar_json(
                    destino / f"{identificador}.json",
                    dados,
                )

                indice["candidaturas"][identificador] = {
                    "cargo": grupo,
                    "status": "disponivel",
                    "arquivo": (
                        "dados/votacao/2026/"
                        f"{identificador}.json"
                    ),
                }

                contagem[(grupo, "disponivel")] += 1

            salvar_json(
                destino / "indice.json",
                indice,
            )

            print(f"\nDados gerados em: {destino}")

            for (
                grupo,
                status,
            ), quantidade in sorted(contagem.items()):
                print(
                    f"  {grupo} | {status}: {quantidade}"
                )

            print("\nTotais importados por cargo e turno:")

            for (
                grupo,
                turno,
                tipo,
            ), quantidade in sorted(totais.items()):
                print(
                    f"  {grupo} | Turno {turno} "
                    f"| {tipo}: {quantidade}"
                )

            print(
                "\nConcluído. As bases de cadastro "
                "de candidaturas não foram alteradas."
            )

        finally:
            conexao.close()


if __name__ == "__main__":
    main()