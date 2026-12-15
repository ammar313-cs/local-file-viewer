-- Synthetic SQL fixture for the code renderer.
-- It matches the schema of ../data/records.sqlite, so it can run there.

-- Average temperature per station, warmest first, with a hard cap.
WITH station_stats AS (
    SELECT
        s.id,
        s.name,
        COUNT(m.id)                     AS readings,
        ROUND(AVG(m.temperature_c), 1)  AS avg_temperature_c,
        MAX(m.humidity_pct)             AS max_humidity_pct
    FROM stations AS s
    JOIN measurements AS m ON m.station_id = s.id   -- index: measurements_station_idx
    GROUP BY s.id, s.name
)
SELECT name, readings, avg_temperature_c, max_humidity_pct
FROM station_stats
WHERE readings > 0
ORDER BY avg_temperature_c DESC
LIMIT 10;

/* The view in records.sqlite gives a similar answer. */
SELECT * FROM station_summary LIMIT 10;
