# Synthetic Dockerfile fixture for the code renderer (name-based language: dockerfile).
# Nothing builds this file.
FROM python:3.12-slim AS base
ARG APP_USER=fixture
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1
WORKDIR /app

FROM base AS build
COPY pyproject.toml ./
RUN pip install --no-cache-dir hatchling

FROM base AS runtime
RUN useradd --create-home "${APP_USER}"
COPY --from=build /usr/local/lib/python3.12 /usr/local/lib/python3.12
COPY script.py ./
USER ${APP_USER}
EXPOSE 8080
HEALTHCHECK --interval=30s CMD python -c "print('ok')"
ENTRYPOINT ["python", "script.py"]
