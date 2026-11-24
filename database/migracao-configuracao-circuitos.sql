-- Configuração das caixas e conexões do simulador.
-- Rode uma única vez em bancos já existentes (não recrie o banco).
USE logic_gate;

ALTER TABLE fase
    ADD COLUMN caixas_quantidade TINYINT UNSIGNED NOT NULL DEFAULT 1,
    ADD COLUMN conexoes_json TEXT NULL;

UPDATE fase f
   SET caixas_quantidade = GREATEST(
       1,
       LEAST(16, COALESCE((
           SELECT SUM(fp.quantidade_disponivel)
             FROM fase_porta fp
            WHERE fp.fase_id = f.id
       ), 1))
   );
