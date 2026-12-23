#!/usr/bin/env python3
"""Prova concorrente reproduzível — Studio Flora (SQLite stdlib).

Demonstra a falha da restrição por início idêntico e verifica a regra de
intervalo semiaberto [início, fim) numa agenda única de profissional.

Execução:
    python3 prova.py

Gera:
    resultados-prova.json (ao lado deste arquivo)

Não instala nada, não acessa rede nem dados externos. Usa apenas a biblioteca
padrão do Python e um banco SQLite temporário.
"""

from __future__ import annotations

import json
import platform
import sqlite3
import tempfile
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from pathlib import Path

AQUI = Path(__file__).resolve().parent
SAIDA = AQUI / "resultados-prova.json"

FMT = "%Y-%m-%d %H:%M"
DATA = "2026-12-23"
BIA = "bia"
NINA = "nina"
CORTE = "corte"
DURACAO_CORTE = 45
PRECO_CENTAVOS = 8000

H_17_00 = f"{DATA} 17:00"
H_17_15 = f"{DATA} 17:15"
H_18_00 = f"{DATA} 18:00"
H_18_15 = f"{DATA} 18:15"
H_18_30 = f"{DATA} 18:30"
H_18_44 = f"{DATA} 18:44"
H_18_45 = f"{DATA} 18:45"
H_19_00 = f"{DATA} 19:00"
H_19_15 = f"{DATA} 19:15"
H_19_30 = f"{DATA} 19:30"

RODADAS_ANTES = 20
RODADAS_DISPUTA_2 = 30
RODADAS_DISPUTA_8 = 15
RODADAS_PARCIAL_CONCORRENTE = 20
RODADAS_REPETICAO_CONCORRENTE = 20


def somar_minutos(inicio: str, minutos: int) -> str:
    return (datetime.strptime(inicio, FMT) + timedelta(minutes=minutos)).strftime(FMT)


def diferenca_minutos(inicio: str, fim: str) -> int:
    delta = datetime.strptime(fim, FMT) - datetime.strptime(inicio, FMT)
    return int(delta.total_seconds() // 60)


def sobreposicao(a_inicio: str, a_fim: str, b_inicio: str, b_fim: str) -> bool:
    """Predicado da regra: intervalos semiabertos se cruzam se a.inicio < b.fim e a.fim > b.inicio."""
    return a_inicio < b_fim and a_fim > b_inicio


# ---------------------------------------------------------------------------
# Esquema anterior: restrição apenas por início idêntico (como ../conflito.py)
# ---------------------------------------------------------------------------

def criar_base_antes(caminho: Path) -> None:
    conn = sqlite3.connect(caminho)
    try:
        conn.execute(
            "CREATE TABLE reservas ("
            "cliente TEXT NOT NULL, "
            "profissional TEXT NOT NULL, "
            "horario TEXT NOT NULL, "
            "UNIQUE(profissional, horario)"
            ")"
        )
        conn.commit()
    finally:
        conn.close()


def inserir_antes(caminho: Path, cliente: str, profissional: str, horario: str, barreira=None) -> int:
    conn = sqlite3.connect(caminho, timeout=10.0)
    try:
        conn.execute("PRAGMA busy_timeout = 10000")
        if barreira is not None:
            barreira.wait(timeout=15)
        with conn:
            cur = conn.execute(
                "INSERT OR IGNORE INTO reservas(cliente, profissional, horario) VALUES (?, ?, ?)",
                (cliente, profissional, horario),
            )
            return cur.rowcount
    finally:
        conn.close()


def contar_antes(caminho: Path, profissional: str = "Bia") -> int:
    conn = sqlite3.connect(caminho)
    try:
        return conn.execute(
            "SELECT COUNT(*) FROM reservas WHERE profissional = ?", (profissional,)
        ).fetchone()[0]
    finally:
        conn.close()


def linhas_antes(caminho: Path) -> list[dict]:
    conn = sqlite3.connect(caminho)
    conn.row_factory = sqlite3.Row
    try:
        return [dict(r) for r in conn.execute("SELECT cliente, profissional, horario FROM reservas ORDER BY horario, cliente")]
    finally:
        conn.close()


def livres_inicio_identico(
    caminho: Path,
    profissional: str,
    data: str = DATA,
    inicio_janela: str = "17:00",
    fim_janela: str = "20:15",
    passo: int = 30,
    duracao: int = DURACAO_CORTE,
    a_partir_de: str | None = None,
) -> list[str]:
    """Disponibilidade ingênua: só olha se o início exato está ocupado."""
    conn = sqlite3.connect(caminho)
    try:
        ocupados = {
            r[0]
            for r in conn.execute(
                "SELECT horario FROM reservas WHERE profissional = ?", (profissional,)
            )
        }
    finally:
        conn.close()

    cursor = datetime.strptime(f"{data} {inicio_janela}", FMT)
    limite = datetime.strptime(f"{data} {fim_janela}", FMT) - timedelta(minutes=duracao)
    livres: list[str] = []
    while cursor <= limite:
        horario = cursor.strftime(FMT)
        if (a_partir_de is None or horario >= a_partir_de) and horario not in ocupados:
            livres.append(horario)
        cursor += timedelta(minutes=passo)
    return livres


# ---------------------------------------------------------------------------
# Esquema depois: intervalo [início, fim) garantido no banco
# ---------------------------------------------------------------------------

SCHEMA_DEPOIS = """
CREATE TABLE profissionais (
    id TEXT PRIMARY KEY,
    nome TEXT NOT NULL
);

CREATE TABLE servicos (
    id TEXT PRIMARY KEY,
    nome TEXT NOT NULL,
    duracao_min INTEGER NOT NULL CHECK (duracao_min > 0),
    preco_centavos INTEGER NOT NULL CHECK (preco_centavos >= 0)
);

CREATE TABLE reservas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    cliente TEXT NOT NULL,
    profissional_id TEXT NOT NULL REFERENCES profissionais(id),
    servico_id TEXT NOT NULL REFERENCES servicos(id),
    inicio TEXT NOT NULL,
    fim TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'confirmada'
        CHECK (status IN ('confirmada', 'cancelada')),
    chave_idempotencia TEXT NOT NULL UNIQUE,
    canal TEXT NOT NULL CHECK (canal IN ('autoatendimento', 'recepcao')),
    CHECK (fim > inicio)
);

CREATE INDEX ix_reservas_agenda
    ON reservas(profissional_id, status, inicio, fim);

CREATE TRIGGER trg_reservas_sem_sobreposicao_insert
BEFORE INSERT ON reservas
WHEN NEW.status = 'confirmada'
BEGIN
    SELECT CASE WHEN EXISTS (
        SELECT 1
        FROM reservas r
        WHERE r.profissional_id = NEW.profissional_id
          AND r.status = 'confirmada'
          AND r.inicio < NEW.fim
          AND r.fim > NEW.inicio
    ) THEN RAISE(ABORT, 'CONFLITO_AGENDA') END;
END;

CREATE TRIGGER trg_reservas_sem_sobreposicao_update
BEFORE UPDATE OF profissional_id, inicio, fim, status ON reservas
WHEN NEW.status = 'confirmada'
BEGIN
    SELECT CASE WHEN EXISTS (
        SELECT 1
        FROM reservas r
        WHERE r.id <> NEW.id
          AND r.profissional_id = NEW.profissional_id
          AND r.status = 'confirmada'
          AND r.inicio < NEW.fim
          AND r.fim > NEW.inicio
    ) THEN RAISE(ABORT, 'CONFLITO_AGENDA') END;
END;
"""


def abrir(caminho: Path) -> sqlite3.Connection:
    conn = sqlite3.connect(caminho, timeout=15.0, isolation_level=None)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA busy_timeout = 15000")
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def criar_base_depois(caminho: Path) -> str:
    conn = sqlite3.connect(caminho)
    try:
        modo = conn.execute("PRAGMA journal_mode = WAL").fetchone()[0]
        conn.executescript(SCHEMA_DEPOIS)
        conn.execute("INSERT INTO profissionais(id, nome) VALUES (?, ?)", (BIA, "Bia"))
        conn.execute("INSERT INTO profissionais(id, nome) VALUES (?, ?)", (NINA, "Nina"))
        conn.execute(
            "INSERT INTO servicos(id, nome, duracao_min, preco_centavos) VALUES (?, ?, ?, ?)",
            (CORTE, "Corte", DURACAO_CORTE, PRECO_CENTAVOS),
        )
        conn.commit()
        return str(modo).lower()
    finally:
        conn.close()


def limpar_reservas(caminho: Path) -> None:
    conn = abrir(caminho)
    try:
        conn.execute("DELETE FROM reservas")
    finally:
        conn.close()


def reservar(
    caminho: Path,
    cliente: str,
    profissional_id: str,
    inicio: str,
    chave: str,
    canal: str = "autoatendimento",
    servico_id: str = CORTE,
    barreira=None,
) -> dict:
    """Tenta confirmar uma reserva numa transação BEGIN IMMEDIATE.

    A regra de sobreposição é garantida pelo gatilho no banco; aqui ficam a
    idempotência (chave única) e o cálculo de fim = início + duração do serviço.
    """
    conn = abrir(caminho)
    try:
        if barreira is not None:
            barreira.wait(timeout=15)

        for _ in range(200):
            try:
                conn.execute("BEGIN IMMEDIATE")
                break
            except sqlite3.OperationalError as exc:
                if "locked" in str(exc).lower() or "busy" in str(exc).lower():
                    time.sleep(0.01)
                    continue
                raise
        else:
            raise RuntimeError("não foi possível obter o lock de escrita")

        try:
            existente = conn.execute(
                "SELECT id, cliente, profissional_id, servico_id, inicio, fim, status "
                "FROM reservas WHERE chave_idempotencia = ?",
                (chave,),
            ).fetchone()
            if existente is not None:
                mesmo_pedido = (
                    existente["cliente"] == cliente
                    and existente["profissional_id"] == profissional_id
                    and existente["servico_id"] == servico_id
                    and existente["inicio"] == inicio
                )
                conn.execute("COMMIT")
                if mesmo_pedido:
                    return {
                        "resultado": "repetida",
                        "id": existente["id"],
                        "inicio": existente["inicio"],
                        "fim": existente["fim"],
                        "status": existente["status"],
                    }
                return {
                    "resultado": "erro_chave_idempotencia",
                    "id": existente["id"],
                    "motivo": "payload_diferente",
                }

            servico = conn.execute(
                "SELECT duracao_min FROM servicos WHERE id = ?", (servico_id,)
            ).fetchone()
            if servico is None:
                conn.execute("ROLLBACK")
                return {"resultado": "rejeitada", "motivo": "servico_desconhecido"}

            fim = somar_minutos(inicio, servico["duracao_min"])
            try:
                cur = conn.execute(
                    "INSERT INTO reservas("
                    "cliente, profissional_id, servico_id, inicio, fim, status, chave_idempotencia, canal"
                    ") VALUES (?, ?, ?, ?, ?, 'confirmada', ?, ?)",
                    (cliente, profissional_id, servico_id, inicio, fim, chave, canal),
                )
            except sqlite3.IntegrityError as exc:
                conn.execute("ROLLBACK")
                mensagem = str(exc)
                if "CONFLITO_AGENDA" in mensagem:
                    return {"resultado": "conflito", "motivo": "sobreposicao"}
                if "CHECK constraint failed" in mensagem:
                    return {"resultado": "rejeitada", "motivo": "intervalo_invalido"}
                raise

            conn.execute("COMMIT")
            return {
                "resultado": "confirmada",
                "id": cur.lastrowid,
                "inicio": inicio,
                "fim": fim,
            }
        except Exception:
            if conn.in_transaction:
                conn.execute("ROLLBACK")
            raise
    finally:
        conn.close()


def cancelar(caminho: Path, reserva_id: int, cliente: str | None = None) -> dict:
    conn = abrir(caminho)
    try:
        conn.execute("BEGIN IMMEDIATE")
        linha = conn.execute(
            "SELECT id, cliente, status FROM reservas WHERE id = ?", (reserva_id,)
        ).fetchone()
        if linha is None:
            conn.execute("ROLLBACK")
            return {"resultado": "nao_encontrada"}
        if cliente is not None and linha["cliente"] != cliente:
            conn.execute("ROLLBACK")
            return {"resultado": "nao_autorizada"}
        if linha["status"] == "cancelada":
            conn.execute("COMMIT")
            return {"resultado": "ja_cancelada", "id": reserva_id}
        conn.execute("UPDATE reservas SET status = 'cancelada' WHERE id = ?", (reserva_id,))
        conn.execute("COMMIT")
        return {"resultado": "cancelada", "id": reserva_id}
    except Exception:
        if conn.in_transaction:
            conn.execute("ROLLBACK")
        raise
    finally:
        conn.close()


def reservas_confirmadas(caminho: Path, profissional_id: str | None = None) -> list[dict]:
    conn = abrir(caminho)
    try:
        if profissional_id is None:
            linhas = conn.execute(
                "SELECT id, cliente, profissional_id, servico_id, inicio, fim, status, chave_idempotencia, canal "
                "FROM reservas WHERE status = 'confirmada' ORDER BY inicio, cliente"
            ).fetchall()
        else:
            linhas = conn.execute(
                "SELECT id, cliente, profissional_id, servico_id, inicio, fim, status, chave_idempotencia, canal "
                "FROM reservas WHERE status = 'confirmada' AND profissional_id = ? ORDER BY inicio, cliente",
                (profissional_id,),
            ).fetchall()
        return [dict(r) for r in linhas]
    finally:
        conn.close()


def todas_reservas(caminho: Path) -> list[dict]:
    conn = abrir(caminho)
    try:
        linhas = conn.execute(
            "SELECT id, cliente, profissional_id, inicio, fim, status, chave_idempotencia, canal "
            "FROM reservas ORDER BY id"
        ).fetchall()
        return [dict(r) for r in linhas]
    finally:
        conn.close()


def horarios_livres_intervalo(
    caminho: Path,
    profissional_id: str,
    data: str = DATA,
    inicio_janela: str = "17:00",
    fim_janela: str = "20:15",
    passo: int = 15,
    duracao: int = DURACAO_CORTE,
    a_partir_de: str | None = None,
) -> list[str]:
    """Disponibilidade pela regra de intervalo: usa o mesmo predicado do gatilho."""
    conn = abrir(caminho)
    try:
        cursor = datetime.strptime(f"{data} {inicio_janela}", FMT)
        limite = datetime.strptime(f"{data} {fim_janela}", FMT) - timedelta(minutes=duracao)
        livres: list[str] = []
        while cursor <= limite:
            inicio = cursor.strftime(FMT)
            fim = (cursor + timedelta(minutes=duracao)).strftime(FMT)
            if a_partir_de is None or inicio >= a_partir_de:
                ocupado = conn.execute(
                    "SELECT EXISTS ("
                    "SELECT 1 FROM reservas "
                    "WHERE profissional_id = ? AND status = 'confirmada' "
                    "AND inicio < ? AND fim > ?"
                    ")",
                    (profissional_id, fim, inicio),
                ).fetchone()[0]
                if not ocupado:
                    livres.append(inicio)
            cursor += timedelta(minutes=passo)
        return livres
    finally:
        conn.close()


def em_paralelo(tarefas) -> list:
    barreira = threading.Barrier(len(tarefas))
    with ThreadPoolExecutor(max_workers=len(tarefas)) as pool:
        futuros = [pool.submit(tarefa, barreira) for tarefa in tarefas]
        return [f.result() for f in futuros]


def contar_sobreposicoes(linhas: list[dict]) -> int:
    total = 0
    for i, a in enumerate(linhas):
        for b in linhas[i + 1 :]:
            if a["profissional_id"] == b["profissional_id"] and sobreposicao(
                a["inicio"], a["fim"], b["inicio"], b["fim"]
            ):
                total += 1
    return total


# ---------------------------------------------------------------------------
# Experimentos
# ---------------------------------------------------------------------------

def rodar_experimentos() -> tuple[list[dict], dict, list[str]]:
    testes: list[dict] = []
    with tempfile.TemporaryDirectory(prefix="studio-flora-prova-") as tmp:
        tmp_dir = Path(tmp)

        # ---- ANTES ---------------------------------------------------------
        base_antes = tmp_dir / "antes.db"
        criar_base_antes(base_antes)

        ok_identicos = 0
        for _ in range(RODADAS_ANTES):
            tmp_conn = sqlite3.connect(base_antes)
            tmp_conn.execute("DELETE FROM reservas")
            tmp_conn.commit()
            tmp_conn.close()
            resultados = em_paralelo(
                [
                    lambda b: inserir_antes(base_antes, "Lia", "Bia", H_18_00, b),
                    lambda b: inserir_antes(base_antes, "Ana", "Bia", H_18_00, b),
                ]
            )
            if sum(resultados) == 1 and contar_antes(base_antes) == 1:
                ok_identicos += 1
        assert ok_identicos == RODADAS_ANTES
        testes.append(
            {
                "id": "antes_inicio_identico",
                "titulo": "Restrição antiga por início idêntico: só uma reserva às 18h",
                "tipo": "falha_anterior",
                "cenario": (
                    "20 rodadas com barreira: Lia e Ana pedem Bia em 2026-12-23 18:00; "
                    "INSERT OR IGNORE em UNIQUE(profissional, horario), como ../conflito.py."
                ),
                "rodadas": RODADAS_ANTES,
                "observado": {
                    "rodadas_com_exatamente_uma_reserva": ok_identicos,
                    "exemplo_reservas": linhas_antes(base_antes),
                    "leitura": "A restrição antiga cobre início idêntico. Isso não prova a regra de duração.",
                },
                "passou": True,
            }
        )

        ok_parcial = 0
        sobrepostas = 0
        exemplo_parcial: list[dict] = []
        disponibilidade_ingenua: list[str] = []
        for _ in range(RODADAS_ANTES):
            tmp_conn = sqlite3.connect(base_antes)
            tmp_conn.execute("DELETE FROM reservas")
            tmp_conn.commit()
            tmp_conn.close()
            resultados = em_paralelo(
                [
                    lambda b: inserir_antes(base_antes, "Lia", "Bia", H_18_00, b),
                    lambda b: inserir_antes(base_antes, "Ana", "Bia", H_18_30, b),
                ]
            )
            linhas = linhas_antes(base_antes)
            if sum(resultados) == 2 and len(linhas) == 2:
                ok_parcial += 1
            if len(linhas) == 2:
                exemplo_parcial = linhas
                fim_lia = somar_minutos(linhas[0]["horario"], DURACAO_CORTE)
                fim_ana = somar_minutos(linhas[1]["horario"], DURACAO_CORTE)
                if sobreposicao(linhas[0]["horario"], fim_lia, linhas[1]["horario"], fim_ana):
                    sobrepostas += 1
        assert ok_parcial == RODADAS_ANTES and sobrepostas == RODADAS_ANTES

        # Disponibilidade ingênua depois de Lia ocupar 18h (mesma base do exemplo).
        tmp_conn = sqlite3.connect(base_antes)
        tmp_conn.execute("DELETE FROM reservas")
        tmp_conn.commit()
        tmp_conn.close()
        inserir_antes(base_antes, "Lia", "Bia", H_18_00)
        disponibilidade_ingenua = livres_inicio_identico(base_antes, "Bia", a_partir_de=H_18_00)
        assert H_18_30 in disponibilidade_ingenua and H_19_00 in disponibilidade_ingenua

        testes.append(
            {
                "id": "antes_sobreposicao_parcial",
                "titulo": "Falha anterior: 18h e 18h30 geram duas reservas sobrepostas",
                "tipo": "falha_anterior",
                "cenario": (
                    "20 rodadas concorrentes com barreira: Lia pede Bia 18:00 e Ana pede Bia 18:30. "
                    "O UNIQUE(profissional, horario) compara só o início exato."
                ),
                "rodadas": RODADAS_ANTES,
                "observado": {
                    "rodadas_com_duas_reservas": ok_parcial,
                    "rodadas_com_sobreposicao": sobrepostas,
                    "exemplo_reservas": exemplo_parcial,
                    "sobreposicao_minutos": 15,
                    "disponibilidade_ingenua_depois_de_lia_18h": disponibilidade_ingenua,
                    "leitura": (
                        "A reserva de 18h ocupa [18:00, 18:45). Ana em 18:30 ocupa [18:30, 19:15). "
                        "Os inícios são diferentes, então o UNIQUE antigo deixa passar as duas; "
                        "a disponibilidade ingênua também oferece 18:30 como livre."
                    ),
                },
                "passou": True,
            }
        )

        # ---- DEPOIS --------------------------------------------------------
        base_depois = tmp_dir / "depois.db"
        modo_journal = criar_base_depois(base_depois)

        # 1) Disputa atômica: 2 pedidos idênticos simultâneos.
        ok_disputa_2 = 0
        vencedores_2 = {"Lia": 0, "Ana": 0}
        exemplo_disputa: list[dict] = []
        for rodada in range(RODADAS_DISPUTA_2):
            limpar_reservas(base_depois)
            resultados = em_paralelo(
                [
                    lambda b: reservar(base_depois, "Lia", BIA, H_18_00, f"d2-{rodada}-lia", canal="autoatendimento", barreira=b),
                    lambda b: reservar(base_depois, "Ana", BIA, H_18_00, f"d2-{rodada}-ana", canal="recepcao", barreira=b),
                ]
            )
            confirmadas = [r for r in resultados if r["resultado"] == "confirmada"]
            conflitos = [r for r in resultados if r["resultado"] == "conflito"]
            ativas = reservas_confirmadas(base_depois, BIA)
            if len(confirmadas) == 1 and len(conflitos) == 1 and len(ativas) == 1:
                ok_disputa_2 += 1
            if len(resultados) == 2 and exemplo_disputa == []:
                exemplo_disputa = resultados
            clientes_confirmadas = {r["cliente"] for r in ativas}
            if "Lia" in clientes_confirmadas:
                vencedores_2["Lia"] += 1
            if "Ana" in clientes_confirmadas:
                vencedores_2["Ana"] += 1
        assert ok_disputa_2 == RODADAS_DISPUTA_2
        assert sum(vencedores_2.values()) == RODADAS_DISPUTA_2
        testes.append(
            {
                "id": "depois_disputa_atomica_2",
                "titulo": "Solução atômica: Lia e Ana disputam 18h, só uma confirma",
                "tipo": "solucao",
                "cenario": (
                    "30 rodadas com barreira de 2 threads, conexões SQLite distintas, BEGIN IMMEDIATE e "
                    "gatilho de sobreposição; Lia pede pelo autoatendimento e Ana pela recepção, ambas Bia 18:00."
                ),
                "rodadas": RODADAS_DISPUTA_2,
                "observado": {
                    "rodadas_com_uma_confirmada_e_um_conflito": ok_disputa_2,
                    "vencedores_observados": vencedores_2,
                    "exemplo_resultados": exemplo_disputa,
                    "leitura": "O vencedor varia com a ordem real de aquisição do lock; o total confirmado é sempre 1.",
                },
                "passou": True,
            }
        )

        # 2) Disputa com 8 clientes simultâneos.
        clientes_8 = ["Lia", "Ana", "Carla", "Duda", "Eva", "Fabi", "Gaby", "Helô"]
        ok_disputa_8 = 0
        for rodada in range(RODADAS_DISPUTA_8):
            limpar_reservas(base_depois)
            resultados = em_paralelo(
                [
                    lambda b, nome=nome, indice=indice: reservar(
                        base_depois,
                        nome,
                        BIA,
                        H_18_00,
                        f"d8-{rodada}-{nome}",
                        canal=("autoatendimento" if indice % 2 == 0 else "recepcao"),
                        barreira=b,
                    )
                    for indice, nome in enumerate(clientes_8)
                ]
            )
            confirmadas = [r for r in resultados if r["resultado"] == "confirmada"]
            conflitos = [r for r in resultados if r["resultado"] == "conflito"]
            if len(confirmadas) == 1 and len(conflitos) == 7 and len(reservas_confirmadas(base_depois, BIA)) == 1:
                ok_disputa_8 += 1
        assert ok_disputa_8 == RODADAS_DISPUTA_8
        testes.append(
            {
                "id": "depois_disputa_atomica_8",
                "titulo": "Solução atômica sob mais concorrência: 8 pedidos, 1 confirmação",
                "tipo": "solucao",
                "cenario": (
                    "15 rodadas com barreira de 8 threads pedindo Bia 18:00; "
                    "espera-se 1 confirmada, 7 conflitos e 1 reserva ativa."
                ),
                "rodadas": RODADAS_DISPUTA_8,
                "observado": {
                    "rodadas_com_uma_confirmada_e_sete_conflitos": ok_disputa_8,
                    "clientes_por_rodada": clientes_8,
                },
                "passou": True,
            }
        )

        # 3) Sobreposição parcial.
        limpar_reservas(base_depois)
        r_lia = reservar(base_depois, "Lia", BIA, H_18_00, "sp-lia")
        assert r_lia["resultado"] == "confirmada"
        r_18_15 = reservar(base_depois, "Ana", BIA, H_18_15, "sp-ana-1815", canal="recepcao")
        r_18_30 = reservar(base_depois, "Carla", BIA, H_18_30, "sp-carla-1830", canal="recepcao")
        assert r_18_15["resultado"] == "conflito" and r_18_15["motivo"] == "sobreposicao"
        assert r_18_30["resultado"] == "conflito" and r_18_30["motivo"] == "sobreposicao"
        livres_apos_18 = horarios_livres_intervalo(base_depois, BIA, a_partir_de=H_18_00)
        assert H_18_15 not in livres_apos_18 and H_18_30 not in livres_apos_18
        assert H_18_45 in livres_apos_18 and H_19_00 in livres_apos_18

        ok_parcial_conc = 0
        exemplo_parcial_conc: list[dict] = []
        for rodada in range(RODADAS_PARCIAL_CONCORRENTE):
            limpar_reservas(base_depois)
            resultados = em_paralelo(
                [
                    lambda b: reservar(base_depois, "Lia", BIA, H_18_00, f"pc-{rodada}-lia", canal="autoatendimento", barreira=b),
                    lambda b: reservar(base_depois, "Ana", BIA, H_18_15, f"pc-{rodada}-ana", canal="recepcao", barreira=b),
                ]
            )
            confirmadas = [r for r in resultados if r["resultado"] == "confirmada"]
            conflitos = [r for r in resultados if r["resultado"] == "conflito"]
            if len(confirmadas) == 1 and len(conflitos) == 1 and len(reservas_confirmadas(base_depois, BIA)) == 1:
                ok_parcial_conc += 1
            if not exemplo_parcial_conc:
                exemplo_parcial_conc = resultados
        assert ok_parcial_conc == RODADAS_PARCIAL_CONCORRENTE
        testes.append(
            {
                "id": "depois_sobreposicao_parcial",
                "titulo": "Sobreposição parcial rejeitada (18h15 e 18h30 contra 18h)",
                "tipo": "solucao",
                "cenario": (
                    "Lia confirma Bia 18:00 (fim 18:45). Ana tenta 18:15 e Carla tenta 18:30, "
                    "sequencialmente e depois em 20 rodadas concorrentes Lia 18:00 vs Ana 18:15."
                ),
                "rodadas": RODADAS_PARCIAL_CONCORRENTE,
                "observado": {
                    "sequencial_18_15": r_18_15,
                    "sequencial_18_30": r_18_30,
                    "disponibilidade_apos_18h_em_grade_15min": livres_apos_18,
                    "rodadas_concorrentes_com_uma_so": ok_parcial_conc,
                    "exemplo_concorrente": exemplo_parcial_conc,
                },
                "passou": True,
            }
        )

        # 4) Borda contígua e intervalo inválido.
        limpar_reservas(base_depois)
        borda_lia = reservar(base_depois, "Lia", BIA, H_18_00, "borda-lia")
        borda_ana = reservar(base_depois, "Ana", BIA, H_18_45, "borda-ana", canal="recepcao")
        borda_carla = reservar(base_depois, "Carla", BIA, H_17_15, "borda-carla", canal="recepcao")
        assert borda_lia["resultado"] == "confirmada"
        assert borda_ana["resultado"] == "confirmada"
        assert borda_carla["resultado"] == "confirmada"
        borda_duda = reservar(base_depois, "Duda", BIA, H_18_44, "borda-duda")
        assert borda_duda["resultado"] == "conflito"
        ativas_borda = reservas_confirmadas(base_depois, BIA)
        assert [r["inicio"] for r in ativas_borda] == [H_17_15, H_18_00, H_18_45]

        conn = abrir(base_depois)
        try:
            try:
                conn.execute(
                    "INSERT INTO reservas(cliente, profissional_id, servico_id, inicio, fim, status, chave_idempotencia, canal) "
                    "VALUES ('Teste', ?, ?, ?, ?, 'confirmada', 'invertido', 'recepcao')",
                    (BIA, CORTE, H_19_00, H_18_00),
                )
                raise AssertionError("intervalo invertido deveria ser rejeitado")
            except sqlite3.IntegrityError as exc:
                erro_invertido = str(exc)
                assert "CHECK constraint failed" in erro_invertido
        finally:
            conn.close()

        testes.append(
            {
                "id": "depois_borda_contigua",
                "titulo": "Borda contígua aceita; 1 minuto de sobreposição rejeitado",
                "tipo": "solucao",
                "cenario": (
                    "Lia 18:00–18:45; Ana tenta 18:45–19:30 (encostada depois) e Carla 17:15–18:00 "
                    "(encostada antes). Duda tenta 18:44–19:29. Também se testa fim < início direto no banco."
                ),
                "rodadas": 1,
                "observado": {
                    "resultado_ana_18_45": borda_ana,
                    "resultado_carla_17_15": borda_carla,
                    "resultado_duda_18_44": borda_duda,
                    "reservas_confirmadas_bia": [
                        {"cliente": r["cliente"], "inicio": r["inicio"], "fim": r["fim"]} for r in ativas_borda
                    ],
                    "erro_intervalo_invertido": erro_invertido,
                },
                "passou": True,
            }
        )

        # 5) Outra profissional não conflita.
        limpar_reservas(base_depois)
        outra_lia = reservar(base_depois, "Lia", BIA, H_18_00, "pro-lia-bia")
        outra_ana = reservar(base_depois, "Ana", NINA, H_18_00, "pro-ana-nina", canal="recepcao")
        assert outra_lia["resultado"] == "confirmada" and outra_ana["resultado"] == "confirmada"
        ativas_bia = reservas_confirmadas(base_depois, BIA)
        ativas_nina = reservas_confirmadas(base_depois, NINA)
        assert len(ativas_bia) == 1 and len(ativas_nina) == 1
        testes.append(
            {
                "id": "depois_outra_profissional",
                "titulo": "Outra profissional: mesmo horário com Bia e Nina é aceito",
                "tipo": "solucao",
                "cenario": "Lia confirma Bia 18:00; Ana confirma Nina 18:00 no mesmo salão.",
                "rodadas": 1,
                "observado": {
                    "reserva_bia": {"cliente": ativas_bia[0]["cliente"], "inicio": ativas_bia[0]["inicio"], "fim": ativas_bia[0]["fim"]},
                    "reserva_nina": {"cliente": ativas_nina[0]["cliente"], "inicio": ativas_nina[0]["inicio"], "fim": ativas_nina[0]["fim"]},
                    "reservas_confirmadas_bia": len(ativas_bia),
                    "reservas_confirmadas_nina": len(ativas_nina),
                },
                "passou": True,
            }
        )

        # 6) Cancelamento libera o intervalo e preserva o histórico.
        limpar_reservas(base_depois)
        canc_lia = reservar(base_depois, "Lia", BIA, H_18_00, "canc-lia")
        assert canc_lia["resultado"] == "confirmada"
        id_lia = canc_lia["id"]
        negado = cancelar(base_depois, id_lia, cliente="Ana")
        assert negado["resultado"] == "nao_autorizada"
        assert len(reservas_confirmadas(base_depois, BIA)) == 1
        cancelada = cancelar(base_depois, id_lia, cliente="Lia")
        assert cancelada["resultado"] == "cancelada"
        cancelada_de_novo = cancelar(base_depois, id_lia, cliente="Lia")
        assert cancelada_de_novo["resultado"] == "ja_cancelada"
        assert len(reservas_confirmadas(base_depois, BIA)) == 0
        canc_ana = reservar(base_depois, "Ana", BIA, H_18_00, "canc-ana", canal="recepcao")
        assert canc_ana["resultado"] == "confirmada"
        assert len(reservas_confirmadas(base_depois, BIA)) == 1
        historico = todas_reservas(base_depois)
        assert len(historico) == 2 and sum(1 for r in historico if r["status"] == "cancelada") == 1

        # Reativar sem revalidar deve ser barrado pelo gatilho de UPDATE.
        conn = abrir(base_depois)
        try:
            conn.execute("BEGIN IMMEDIATE")
            try:
                conn.execute("UPDATE reservas SET status = 'confirmada' WHERE id = ?", (id_lia,))
                raise AssertionError("reativação sobreposta deveria ser rejeitada")
            except sqlite3.IntegrityError as exc:
                erro_reativacao = str(exc)
                assert "CONFLITO_AGENDA" in erro_reativacao
            conn.execute("ROLLBACK")
        finally:
            conn.close()
        status_lia = next(r["status"] for r in todas_reservas(base_depois) if r["id"] == id_lia)
        assert status_lia == "cancelada"
        testes.append(
            {
                "id": "depois_cancelamento",
                "titulo": "Cancelamento libera o horário, mantém histórico e barra reativação sobreposta",
                "tipo": "solucao",
                "cenario": (
                    "Lia confirma Bia 18:00; Ana tenta cancelar (não autorizada); Lia cancela; "
                    "cancelar de novo é idempotente; Ana reserva Bia 18:00; tentativa de reativar a antiga é rejeitada."
                ),
                "rodadas": 1,
                "observado": {
                    "cancelamento_por_ana": negado,
                    "cancelamento_por_lia": cancelada,
                    "segundo_cancelamento": cancelada_de_novo,
                    "nova_reserva_ana": canc_ana,
                    "historico": historico,
                    "erro_reativacao": erro_reativacao,
                    "status_final_lia": status_lia,
                },
                "passou": True,
            }
        )

        # 7) Repetição segura (idempotência).
        limpar_reservas(base_depois)
        rep_1 = reservar(base_depois, "Lia", BIA, H_18_00, "idem-1")
        rep_2 = reservar(base_depois, "Lia", BIA, H_18_00, "idem-1")
        rep_3 = reservar(base_depois, "Lia", BIA, H_19_00, "idem-1")
        assert rep_1["resultado"] == "confirmada"
        assert rep_2["resultado"] == "repetida" and rep_2["id"] == rep_1["id"]
        assert rep_3["resultado"] == "erro_chave_idempotencia"
        assert len(reservas_confirmadas(base_depois, BIA)) == 1

        ok_repeticao_conc = 0
        exemplo_rep_conc: list[dict] = []
        for rodada in range(RODADAS_REPETICAO_CONCORRENTE):
            limpar_reservas(base_depois)
            resultados = em_paralelo(
                [
                    lambda b: reservar(base_depois, "Lia", BIA, H_18_00, f"rep-{rodada}", barreira=b),
                    lambda b: reservar(base_depois, "Lia", BIA, H_18_00, f"rep-{rodada}", barreira=b),
                ]
            )
            tipos = sorted(r["resultado"] for r in resultados)
            ids = {r.get("id") for r in resultados}
            if tipos == ["confirmada", "repetida"] and len(ids) == 1 and len(reservas_confirmadas(base_depois, BIA)) == 1:
                ok_repeticao_conc += 1
            if not exemplo_rep_conc:
                exemplo_rep_conc = resultados
        assert ok_repeticao_conc == RODADAS_REPETICAO_CONCORRENTE
        testes.append(
            {
                "id": "depois_repeticao_segura",
                "titulo": "Repetição segura: mesma chave devolve a mesma reserva, sem duplicar",
                "tipo": "solucao",
                "cenario": (
                    "Sequencial: repetir o mesmo pedido com chave idem-1 devolve a reserva original; "
                    "reusar a chave com outro horário é recusado. Concorrente: 20 rodadas de duas "
                    "requisições simultâneas com a mesma chave e mesmo payload."
                ),
                "rodadas": RODADAS_REPETICAO_CONCORRENTE,
                "observado": {
                    "primeira": rep_1,
                    "repeticao_sequencial": rep_2,
                    "chave_reutilizada_com_outro_horario": rep_3,
                    "rodadas_concorrentes_com_uma_reserva": ok_repeticao_conc,
                    "exemplo_concorrente": exemplo_rep_conc,
                },
                "passou": True,
            }
        )

        ambiente = {
            "python": platform.python_version(),
            "sqlite": sqlite3.sqlite_version,
            "plataforma": platform.platform(),
            "journal_mode_depois": modo_journal,
            "execucao": "threads Python com threading.Barrier + ThreadPoolExecutor; conexões SQLite separadas; arquivo temporário",
        }

    limites = [
        "Prova in-process: threads no mesmo processo e host, arquivo SQLite local; não cobre rede, queda de conexão nem múltiplos servidores.",
        "SQLite é single-writer; a serialização dos writes sustenta a atomicidade. Em PostgreSQL, a evolução natural é exclusion constraint com range [início, fim).",
        "O gatilho é específico do SQLite e precisa ser mantido junto com o predicado da consulta de disponibilidade; a prova verifica o caso testado, não elimina risco de deriva futura.",
        "Tempos são texto ISO local fixo (YYYY-MM-DD HH:MM) num único dia fictício; não cobre fuso, horário de verão, virada de dia nem duração variável.",
        "Não há servidor HTTP, interface ou autenticação: autoatendimento e recepção são representados pelo campo canal e por threads concorrentes.",
        "A prova não mede desempenho, latência sob carga alta nem recuperação após falha de processo; lock/rollback são exercitados apenas em operação normal.",
        "O protótipo HTML é uma simulação no navegador e não lê o banco criado por esta prova; a validação com pessoas do salão não foi realizada.",
    ]

    resumo = {
        "testes": len(testes),
        "aprovados": sum(1 for t in testes if t["passou"]),
        "falhas": sum(1 for t in testes if not t["passou"]),
    }
    return testes, {"ambiente": ambiente, "resumo": resumo, "limites": limites}, modo_journal


def main() -> int:
    testes, meta, _modo = rodar_experimentos()
    relatorio = {
        "titulo": "Prova concorrente — Studio Flora (exemplo público fictício)",
        "gerado_em": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "comando": "python3 prova.py",
        "ambiente": meta["ambiente"],
        "resumo": meta["resumo"],
        "testes": testes,
        "limites": meta["limites"],
    }
    SAIDA.write_text(json.dumps(relatorio, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    print("Studio Flora — prova concorrente SQLite")
    print(f"Python {meta['ambiente']['python']} · SQLite {meta['ambiente']['sqlite']} · journal_mode(depois)={meta['ambiente']['journal_mode_depois']}")
    for teste in testes:
        marca = "OK" if teste["passou"] else "FALHOU"
        print(f"[{marca}] {teste['id']} — {teste['titulo']}")
    print(f"{meta['resumo']['aprovados']}/{meta['resumo']['testes']} verificações passaram; resultados em {SAIDA.name}")
    return 0 if meta["resumo"]["falhas"] == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
