-- Esquema fuente de verdad de Ferreteria MyA.
-- Base: ferreteria_mya (MariaDB 10.4, utf8mb4_spanish_ci).
-- Reglas: tablas y columnas en español; CREATE TABLE IF NOT EXISTS o ALTER TABLE;
-- nunca DROP sobre tablas con datos; cada cambio se registra en _migraciones.
-- Aplicar con el usuario ferreteria_dev, nunca con root ni con ferreteria_app.

CREATE TABLE IF NOT EXISTS _migraciones (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(190) NOT NULL,
    aplicada_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_migraciones_nombre (nombre)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;
