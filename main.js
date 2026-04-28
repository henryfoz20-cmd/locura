-- 1. Trigger para validar preço (não permitir <= 0)
CREATE OR REPLACE FUNCTION validar_preco()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.preco <= 0 THEN
        RAISE EXCEPTION 'Preço inválido: %', NEW.preco;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_validar_preco
BEFORE INSERT OR UPDATE ON produtos
FOR EACH ROW
EXECUTE FUNCTION validar_preco();


-- 2. Trigger para atualizar total do pedido (INSERT, UPDATE, DELETE)
CREATE OR REPLACE FUNCTION atualizar_total()
RETURNS TRIGGER AS $$
BEGIN
    UPDATE pedidos
    SET total = (
        SELECT COALESCE(SUM(p.preco), 0)
        FROM pedido_produto pp
        JOIN produtos p ON p.id = pp.produto_id
        WHERE pp.pedido_id = COALESCE(NEW.pedido_id, OLD.pedido_id)
    )
    WHERE id = COALESCE(NEW.pedido_id, OLD.pedido_id);

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_total_pedido
AFTER INSERT OR UPDATE OR DELETE ON pedido_produto
FOR EACH ROW
EXECUTE FUNCTION atualizar_total();


-- 3. Trigger para log de pedidos (INSERT, UPDATE, DELETE)
CREATE TABLE IF NOT EXISTS log_pedidos (
    id SERIAL PRIMARY KEY,
    mensagem TEXT,
    data TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE OR REPLACE FUNCTION log_pedido()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        INSERT INTO log_pedidos (mensagem)
        VALUES ('Novo pedido criado: ' || NEW.id);
    ELSIF TG_OP = 'UPDATE' THEN
        INSERT INTO log_pedidos (mensagem)
        VALUES ('Pedido atualizado: ' || NEW.id || ' - Total: ' || NEW.total);
    ELSIF TG_OP = 'DELETE' THEN
        INSERT INTO log_pedidos (mensagem)
        VALUES ('Pedido excluído: ' || OLD.id);
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_log_pedido
AFTER INSERT OR UPDATE OR DELETE ON pedidos
FOR EACH ROW
EXECUTE FUNCTION log_pedido();