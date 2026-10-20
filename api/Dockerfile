FROM python:3.11-slim

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

EXPOSE 8000

# --host 0.0.0.0 is required inside a container — binding to 127.0.0.1
# (uvicorn's local default) would make it unreachable from other
# containers on the same Docker network, even though it works fine
# when run directly on your machine outside Docker.
CMD ["uvicorn", "server:app", "--host", "0.0.0.0", "--port", "8000"]
